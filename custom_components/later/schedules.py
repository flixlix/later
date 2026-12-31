"""Pending schedules at runtime: arm timers, run due actions, tell subscribers."""

from collections.abc import Callable
from datetime import datetime
import logging
import secrets
from typing import Any, Literal, TypedDict

from homeassistant.components.climate import (
    ATTR_HVAC_MODE,
    ATTR_TARGET_TEMP_HIGH,
    ATTR_TARGET_TEMP_LOW,
    ATTR_TEMPERATURE,
    DOMAIN as CLIMATE_DOMAIN,
    SERVICE_SET_HVAC_MODE,
    SERVICE_SET_TEMPERATURE,
    HVACMode,
)
from homeassistant.const import (
    ATTR_FRIENDLY_NAME,
    SERVICE_TOGGLE,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import (
    CALLBACK_TYPE,
    DOMAIN as HOMEASSISTANT_DOMAIN,
    Context,
    Event,
    EventStateChangedData,
    HomeAssistant,
    callback,
    split_entity_id,
    valid_entity_id,
)
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import (
    async_call_later,
    async_track_point_in_utc_time,
    async_track_state_change_event,
)
from homeassistant.util import dt as dt_util

from .const import (
    ATTR_ACTION,
    ATTR_AT,
    ATTR_DATA,
    ATTR_ENTITY_ID,
    ATTR_IN,
    ATTR_NAME,
    ATTR_REPEAT,
    ATTR_SERVICE,
    DOMAIN,
    EVENT_RAN,
    LATE_AFTER,
    REPEAT_DAYS,
    WAIT_FOR_TARGET,
)
from .schema import due_time, next_due_time
from .store import Schedule, ScheduleStore

_LOGGER = logging.getLogger(__name__)

type ChangeType = Literal[
    "created", "updated", "cancelled", "ran", "late_ran", "failed"
]


class ScheduleChange(TypedDict):
    """What `later/subscribe` pushes: the change, and the pending list after it."""

    type: ChangeType
    schedule: Schedule
    schedules: list[Schedule]


TEMPERATURES = {ATTR_TEMPERATURE, ATTR_TARGET_TEMP_HIGH, ATTR_TARGET_TEMP_LOW}

FORWARDED_SERVICES = {
    f"{HOMEASSISTANT_DOMAIN}.{service}"
    for service in (SERVICE_TURN_ON, SERVICE_TURN_OFF, SERVICE_TOGGLE)
}

type ChangeListener = Callable[[ScheduleChange], None]


def _iso(moment: datetime) -> str:
    return moment.astimezone(dt_util.UTC).replace(microsecond=0).isoformat()


class Schedules:
    """The pending schedules of one Later config entry."""

    def __init__(self, hass: HomeAssistant, store: ScheduleStore) -> None:
        """Wrap the store; nothing is armed until `async_start`."""
        self._hass = hass
        self._store = store
        self._timers: dict[str, CALLBACK_TYPE] = {}
        self._listeners: set[ChangeListener] = set()
        self._started = False

    def get(self, schedule_id: str) -> Schedule | None:
        """The pending schedule with this id, if any."""
        return self._store.get(schedule_id)

    def list(self) -> list[Schedule]:
        """Pending schedules, soonest first."""
        return self._store.list()

    @callback
    def async_subscribe(self, listener: ChangeListener) -> CALLBACK_TYPE:
        """Call `listener` after every change; returns the unsubscribe callback."""
        self._listeners.add(listener)
        return lambda: self._listeners.discard(listener)

    async def async_start(self, _now: datetime | None = None) -> None:
        """Arm future schedules and run the ones missed while Home Assistant was down."""
        self._started = True
        now = dt_util.utcnow()
        missed = []
        for schedule in self._store.list():
            if dt_util.parse_datetime(schedule["run_at"], raise_on_error=True) > now:
                self._arm(schedule)
            else:
                missed.append(schedule["id"])
        for schedule_id in missed:
            await self._async_run(schedule_id, missed=True)

    @callback
    def async_stop(self) -> None:
        """Disarm every timer; the schedules stay stored."""
        self._started = False
        for cancel in self._timers.values():
            cancel()
        self._timers.clear()

    async def async_create(
        self, request: dict[str, Any], *, source: str, user_id: str | None
    ) -> Schedule:
        """Store a schedule from a validated `ADD_SCHEMA` request and arm it."""
        now = dt_util.utcnow()
        schedule = self._build(
            request,
            schedule_id=self._new_id(),
            created_at=now,
            source="card" if source == "card" else "service",
            name=request.get(ATTR_NAME),
            user_id=user_id,
        )
        await self._store.async_put(schedule)
        if self._started:
            self._arm(schedule)
        self._notify("created", schedule)
        return schedule

    async def async_update(
        self, schedule_id: str, request: dict[str, Any], *, user_id: str | None
    ) -> Schedule:
        """Replace a pending schedule's action, due time, repeat and name; it keeps its id.

        From then on it runs with the permissions of `user_id`, who edited it.
        Without a name in `request`, a schedule that had the default name gets the default
        name of its new action and due time; a name someone picked stays.
        """
        old = self._store.get(schedule_id)
        if old is None:
            raise _not_found(schedule_id)
        old_default = self._default_name(
            old["entity_id"],
            old["service"],
            old["data"],
            dt_util.parse_datetime(old["run_at"], raise_on_error=True),
        )
        schedule = self._build(
            request,
            schedule_id=schedule_id,
            created_at=dt_util.parse_datetime(old["created_at"], raise_on_error=True),
            source=old["source"],
            name=request.get(ATTR_NAME)
            or (None if old["name"] == old_default else old["name"]),
            user_id=user_id,
        )
        self._disarm(schedule_id)
        await self._store.async_put(schedule)
        if self._started:
            self._arm(schedule)
        self._notify("updated", schedule)
        return schedule

    def _build(
        self,
        request: dict[str, Any],
        *,
        schedule_id: str,
        created_at: datetime,
        source: Literal["card", "service"],
        name: str | None,
        user_id: str | None,
    ) -> Schedule:
        """A schedule from a validated `ADD_SCHEMA` request; the default name without `name`."""
        run_at = due_time(
            at=request.get(ATTR_AT),
            minutes=request.get(ATTR_IN),
            now=dt_util.utcnow(),
            time_zone=dt_util.get_default_time_zone(),
        )
        entity_id: str | None = request.get(ATTR_ENTITY_ID)
        service = request.get(ATTR_SERVICE) or _shortcut_service(
            request[ATTR_ACTION], entity_id
        )
        return {
            "id": schedule_id,
            "name": name
            or self._default_name(entity_id, service, request[ATTR_DATA], run_at),
            "run_at": _iso(run_at),
            "created_at": _iso(created_at),
            "service": service,
            "data": dict(request[ATTR_DATA]),
            "entity_id": entity_id,
            "repeat": request.get(ATTR_REPEAT),
            "source": source,
            "user_id": user_id,
        }

    async def async_cancel(self, schedule_id: str) -> Schedule:
        """Delete a schedule without running it."""
        self._disarm(schedule_id)
        schedule = await self._store.async_delete(schedule_id)
        if schedule is None:
            raise _not_found(schedule_id)
        self._notify("cancelled", schedule)
        return schedule

    async def async_run_now(self, schedule_id: str) -> None:
        """Run a pending schedule now, without waiting; delete it unless it repeats."""
        if self._store.get(schedule_id) is None:
            raise _not_found(schedule_id)
        await self._async_run(schedule_id, wait=False)

    def _new_id(self) -> str:
        while (schedule_id := secrets.token_hex(4)) and self._store.get(schedule_id):
            pass
        return schedule_id

    def _default_name(
        self,
        entity_id: str | None,
        service: str,
        data: dict[str, Any],
        run_at: datetime,
    ) -> str:
        """`Heater: turn off at 20:00`."""
        target = service
        if entity_id:
            state = self._hass.states.get(entity_id)
            target = (state and state.attributes.get(ATTR_FRIENDLY_NAME)) or entity_id
        clock = dt_util.as_local(run_at).strftime("%H:%M")
        return f"{target}: {_verb(service, data)} at {clock}"

    def _arm(self, schedule: Schedule) -> None:
        schedule_id = schedule["id"]
        self._disarm(schedule_id)

        @callback
        def _due(_now: datetime) -> None:
            self._timers.pop(schedule_id, None)
            self._hass.async_create_task(
                self._async_run(schedule_id), f"later run {schedule_id}"
            )

        self._timers[schedule_id] = async_track_point_in_utc_time(
            self._hass,
            _due,
            dt_util.parse_datetime(schedule["run_at"], raise_on_error=True),
        )

    def _disarm(self, schedule_id: str) -> None:
        if cancel := self._timers.pop(schedule_id, None):
            cancel()

    @callback
    def _wait_for_target(
        self, schedule_id: str, targets: list[str], *, missed: bool
    ) -> None:
        @callback
        def _run(_now: datetime | None = None) -> None:
            self._disarm(schedule_id)
            self._hass.async_create_task(
                self._async_run(schedule_id, missed=missed, wait=False),
                f"later run {schedule_id}",
            )

        @callback
        def _target_changed(_event: Event[EventStateChangedData]) -> None:
            if len(self._unreachable(targets)) < len(targets):
                _run()

        stop_listening = async_track_state_change_event(
            self._hass, targets, _target_changed
        )
        stop_timeout = async_call_later(self._hass, WAIT_FOR_TARGET, _run)

        @callback
        def _stop_waiting() -> None:
            stop_listening()
            stop_timeout()

        self._timers[schedule_id] = _stop_waiting

    def _unreachable(self, targets: list[str]) -> list[str]:
        return [
            entity_id
            for entity_id in targets
            if (state := self._hass.states.get(entity_id)) is None
            or state.state == STATE_UNAVAILABLE
        ]

    def _unreachable_error(self, unreachable: list[str]) -> str:
        return ", ".join(
            f"{entity_id} is unavailable"
            if self._hass.states.get(entity_id)
            else f"{entity_id} does not exist"
            for entity_id in unreachable
        )

    async def _async_run(
        self, schedule_id: str, *, missed: bool = False, wait: bool = True
    ) -> None:
        """Delete the schedule, or move it to its next due time, then call its action once.

        Doing that first means an action that restarts Home Assistant cannot run again.
        `missed`: due while Home Assistant was down, so late however little.
        `wait`: with no target reachable, leave the schedule pending and wait for one.
        """
        self._disarm(schedule_id)
        schedule = self._store.get(schedule_id)
        if schedule is None:
            return
        targets = _targets_skipped_when_unavailable(schedule)
        if wait and targets and self._unreachable(targets) == targets:
            _LOGGER.info(
                "Schedule %s (%s) is due and waits up to %s for its target: %s",
                schedule["id"],
                schedule["name"],
                WAIT_FOR_TARGET,
                self._unreachable_error(targets),
            )
            self._wait_for_target(schedule_id, targets, missed=missed)
            return
        if schedule["repeat"] is None:
            await self._store.async_delete(schedule_id)
        else:
            await self._async_repeat(schedule, REPEAT_DAYS[schedule["repeat"]])
        due = dt_util.parse_datetime(schedule["run_at"], raise_on_error=True)
        ran_at = dt_util.utcnow()
        late = missed or ran_at - due > LATE_AFTER
        unreachable = self._unreachable(targets)
        reachable = not targets or len(unreachable) < len(targets)
        if late and reachable:
            _LOGGER.warning(
                "Schedule %s (%s) was due at %s and runs late at %s",
                schedule["id"],
                schedule["name"],
                schedule["run_at"],
                _iso(ran_at),
            )
        error = await self._async_call(schedule) if reachable else None
        if error is None and unreachable:
            error = self._unreachable_error(unreachable)
            _LOGGER.error(
                "Schedule %s (%s) failed: %s: %s",
                schedule["id"],
                schedule["name"],
                schedule["service"],
                error,
            )
        self._hass.bus.async_fire(
            EVENT_RAN,
            {
                "id": schedule["id"],
                "name": schedule["name"],
                "service": schedule["service"],
                "entity_id": schedule["entity_id"],
                "run_at": schedule["run_at"],
                "ran_at": _iso(ran_at),
                "late": late,
                "success": error is None,
                "error": error,
            },
        )
        if error is not None:
            self._notify("failed", schedule)
        else:
            self._notify("late_ran" if late else "ran", schedule)

    async def _async_repeat(self, schedule: Schedule, every_days: int) -> None:
        """Move a schedule to its next due time."""
        run_at = next_due_time(
            dt_util.parse_datetime(schedule["run_at"], raise_on_error=True),
            every_days=every_days,
            now=dt_util.utcnow(),
            time_zone=dt_util.get_default_time_zone(),
        )
        upcoming: Schedule = {**schedule, "run_at": _iso(run_at)}
        if self._started:
            self._arm(upcoming)
        await self._store.async_put(upcoming)

    async def _async_call(self, schedule: Schedule) -> str | None:
        """Call the action; the error message if it failed. Never retried."""
        domain, service = schedule["service"].split(".", 1)
        data = _call_data(schedule)
        context = Context(user_id=schedule["user_id"])
        try:
            if _sets_mode_and_temperature(schedule["service"], data):
                await self._hass.services.async_call(
                    CLIMATE_DOMAIN,
                    SERVICE_SET_HVAC_MODE,
                    {k: v for k, v in data.items() if k not in TEMPERATURES},
                    blocking=True,
                    context=context,
                )
            await self._hass.services.async_call(
                domain, service, data, blocking=True, context=context
            )
        except Exception as err:  # Not retried; log what failed.
            _LOGGER.exception(
                "Schedule %s (%s) failed: %s on %s",
                schedule["id"],
                schedule["name"],
                schedule["service"],
                schedule["entity_id"] or "no target",
            )
            return str(err) or type(err).__name__
        return None

    @callback
    def _notify(self, change: ChangeType, schedule: Schedule) -> None:
        message: ScheduleChange = {
            "type": change,
            "schedule": schedule,
            "schedules": self._store.list(),
        }
        for listener in list(self._listeners):
            listener(message)


def _call_data(schedule: Schedule) -> dict[str, Any]:
    data = dict(schedule[ATTR_DATA])
    if schedule["entity_id"] and ATTR_ENTITY_ID not in data:
        data[ATTR_ENTITY_ID] = schedule["entity_id"]
    return data


def _targets_skipped_when_unavailable(schedule: Schedule) -> list[str]:
    domain = schedule["service"].split(".", 1)[0]
    return [
        entity_id
        for entity_id in cv.ensure_list_csv(_call_data(schedule).get(ATTR_ENTITY_ID))
        if isinstance(entity_id, str)
        and valid_entity_id(entity_id)
        and (
            split_entity_id(entity_id)[0] == domain
            or schedule["service"] in FORWARDED_SERVICES
        )
    ]


def _sets_mode_and_temperature(service: str, data: dict[str, Any]) -> bool:
    return (
        service == f"{CLIMATE_DOMAIN}.{SERVICE_SET_TEMPERATURE}"
        and ATTR_HVAC_MODE in data
    )


def _verb(service: str, data: dict[str, Any]) -> str:
    """`turn off`, `set temperature`; `heat to 21°` when the action sets a climate mode."""
    mode = data.get(ATTR_HVAC_MODE)
    if not mode or service.split(".", 1)[0] != CLIMATE_DOMAIN:
        return service.split(".", 1)[1].replace("_", " ")
    if mode == HVACMode.OFF:
        return "turn off"
    verb = str(mode).replace("_", " ")
    temperature = data.get(ATTR_TEMPERATURE)
    if isinstance(temperature, (int, float)):
        return f"{verb} to {temperature:g}°"
    return verb


def _shortcut_service(action: str, entity_id: str | None) -> str:
    if entity_id is None:
        raise ServiceValidationError(
            "`action` needs an `entity_id`",
            translation_domain=DOMAIN,
            translation_key="action_needs_entity",
        )
    return f"{entity_id.split('.', 1)[0]}.{action}"


def _not_found(schedule_id: str) -> ServiceValidationError:
    return ServiceValidationError(
        f"No pending schedule with id {schedule_id}",
        translation_domain=DOMAIN,
        translation_key="not_found",
        translation_placeholders={"id": schedule_id},
    )
