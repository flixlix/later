"""A due schedule waits for an unavailable target, and fails if it stays away."""

from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    MockToggleEntity,
    async_capture_events,
    async_mock_service,
    setup_test_component_platform,
)

from custom_components.later.const import DOMAIN, EVENT_RAN

from .common import add, stored

type Advance = Callable[[timedelta | datetime], Awaitable[None]]
type Setup = Callable[[], Awaitable[MockConfigEntry]]

NOW = datetime(2026, 11, 21, 18, 0, tzinfo=dt_util.UTC)


class Plug(MockToggleEntity):
    """A real switch entity, so Home Assistant itself skips it while it is unavailable."""

    _attr_available = True

    @property
    def available(self) -> bool:
        """Whether the device can be reached."""
        return self._attr_available

    def reachable(self, available: bool) -> None:
        """Take the device offline or bring it back."""
        self._attr_available = available
        self.async_write_ha_state()

    @property
    def times_turned_off(self) -> int:
        """How often the device got the command."""
        return sum(method == "turn_off" for method, _ in self.calls)


@pytest.fixture(autouse=True)
def frozen(freezer: FrozenDateTimeFactory) -> None:
    """Start every test at NOW."""
    freezer.move_to(NOW)


@pytest.fixture
async def plugs(hass: HomeAssistant) -> tuple[Plug, Plug]:
    """`switch.heater`, offline, and `switch.lamp`, online."""
    heater, lamp = Plug("heater", "on"), Plug("lamp", "on")
    setup_test_component_platform(hass, "switch", [heater, lamp])
    assert await async_setup_component(hass, "switch", {"switch": {"platform": "test"}})
    await hass.async_block_till_done()
    heater.reachable(False)
    return heater, lamp


async def test_runs_once_when_the_target_comes_back(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
    plugs: tuple[Plug, Plug],
) -> None:
    """Offline when due: pending until it is back, then run once and logged as late."""
    heater, _ = plugs
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    schedule = await add(
        hass, entity_id="switch.heater", action="turn_off", **{"in": 5}
    )

    await advance(timedelta(minutes=5))
    await advance(timedelta(minutes=4))
    assert stored(hass_storage) == [schedule]
    assert ran == []

    heater.reachable(True)
    await hass.async_block_till_done()
    heater.reachable(False)
    heater.reachable(True)
    await advance(timedelta(hours=1))

    assert heater.times_turned_off == 1
    assert stored(hass_storage) == []
    assert [(e.data["success"], e.data["late"]) for e in ran] == [(True, True)]


@pytest.mark.parametrize(
    ("entity_id", "error"),
    [
        ("switch.heater", "switch.heater is unavailable"),
        ("switch.gone", "switch.gone does not exist"),
    ],
)
async def test_fails_when_the_target_stays_away(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
    *,
    plugs: tuple[Plug, Plug],
    caplog: pytest.LogCaptureFixture,
    entity_id: str,
    error: str,
) -> None:
    """After 10 minutes the run fails, the schedule is gone and nothing runs afterwards."""
    heater, _ = plugs
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    schedule = await add(hass, entity_id=entity_id, action="turn_off", **{"in": 5})

    await advance(timedelta(minutes=5))
    await advance(timedelta(minutes=9, seconds=58))
    assert ran == []
    await advance(timedelta(seconds=3))
    heater.reachable(True)
    await advance(timedelta(hours=1))

    assert heater.times_turned_off == 0
    assert stored(hass_storage) == []
    assert [(e.data["success"], e.data["error"]) for e in ran] == [(False, error)]
    assert f"Schedule {schedule['id']}" in caplog.text
    assert "runs late" not in caplog.text


async def test_repeating_schedule_moves_on_after_a_failed_wait(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
    plugs: tuple[Plug, Plug],
) -> None:
    """Today's run fails; tomorrow's runs on time."""
    heater, _ = plugs
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    await add(
        hass, entity_id="switch.heater", action="turn_off", repeat="daily", **{"in": 5}
    )
    due = NOW + timedelta(minutes=5, seconds=11)

    await advance(due)
    await advance(timedelta(minutes=10, seconds=1))
    assert [e.data["success"] for e in ran] == [False]
    [upcoming] = stored(hass_storage)
    assert upcoming["run_at"] == (due + timedelta(days=1)).isoformat()

    heater.reachable(True)
    await advance(due + timedelta(days=1))
    assert heater.times_turned_off == 1
    assert [(e.data["success"], e.data["late"]) for e in ran[1:]] == [(True, False)]


async def test_waits_again_after_a_restart(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
    plugs: tuple[Plug, Plug],
) -> None:
    """Restarted while waiting: the schedule is still pending and waits for its target."""
    heater, _ = plugs
    entry = await setup_later()
    await add(hass, entity_id="switch.heater", action="turn_off", **{"in": 5})
    await advance(timedelta(minutes=5))

    assert await hass.config_entries.async_unload(entry.entry_id)
    heater.reachable(True)
    heater.reachable(False)
    await hass.async_block_till_done()
    assert heater.times_turned_off == 0
    assert await hass.config_entries.async_setup(entry.entry_id)
    await advance(timedelta(seconds=11))
    assert len(stored(hass_storage)) == 1

    heater.reachable(True)
    await hass.async_block_till_done()
    assert heater.times_turned_off == 1
    assert stored(hass_storage) == []


async def test_a_waiting_schedule_does_not_hold_up_other_missed_ones(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    plugs: tuple[Plug, Plug],
) -> None:
    """Two missed schedules: the one for the online switch runs right after startup."""
    _, lamp = plugs
    entry = await setup_later()
    await add(hass, entity_id="switch.heater", action="turn_off", **{"in": 5})
    await add(hass, entity_id="switch.lamp", action="turn_off", **{"in": 6})
    assert await hass.config_entries.async_unload(entry.entry_id)
    await advance(timedelta(minutes=30))

    assert await hass.config_entries.async_setup(entry.entry_id)
    await advance(timedelta(seconds=11))

    assert lamp.times_turned_off == 1


async def test_cancelled_while_waiting(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    plugs: tuple[Plug, Plug],
) -> None:
    """Cancelling ends the wait."""
    heater, _ = plugs
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    schedule = await add(
        hass, entity_id="switch.heater", action="turn_off", **{"in": 5}
    )
    await advance(timedelta(minutes=5))

    await hass.services.async_call(
        DOMAIN, "cancel", {"id": schedule["id"]}, blocking=True
    )
    heater.reachable(True)
    await advance(timedelta(hours=1))

    assert heater.times_turned_off == 0
    assert ran == []


async def test_edited_while_waiting(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_ws_client: Any,
    plugs: tuple[Plug, Plug],
) -> None:
    """Moved to a new due time: the target coming back does not run it early."""
    heater, _ = plugs
    await setup_later()
    schedule = await add(
        hass, entity_id="switch.heater", action="turn_off", **{"in": 5}
    )
    await advance(timedelta(minutes=5))

    client = await hass_ws_client(hass)
    await client.send_json_auto_id(
        {
            "type": "later/update",
            "schedule_id": schedule["id"],
            "entity_id": "switch.heater",
            "action": "turn_off",
            "in": 60,
        }
    )
    assert (await client.receive_json())["success"]
    heater.reachable(True)
    await advance(timedelta(minutes=30))
    assert heater.times_turned_off == 0

    await advance(timedelta(minutes=31))
    assert heater.times_turned_off == 1


async def test_run_now_does_not_wait(
    hass: HomeAssistant,
    setup_later: Setup,
    hass_storage: dict[str, Any],
    plugs: tuple[Plug, Plug],
) -> None:
    """`run_now` on an offline target fails at once."""
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    schedule = await add(
        hass, entity_id="switch.heater", action="turn_off", **{"in": 5}
    )

    await hass.services.async_call(
        DOMAIN, "run_now", {"id": schedule["id"]}, blocking=True
    )

    assert [e.data["success"] for e in ran] == [False]
    assert stored(hass_storage) == []


@pytest.mark.parametrize("service", ["switch.turn_off", "homeassistant.turn_off"])
async def test_several_targets_run_at_once_and_name_the_unavailable_one(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    plugs: tuple[Plug, Plug],
    service: str,
) -> None:
    """The online target is not held up; the run counts as failed for the offline one."""
    _, lamp = plugs
    assert await async_setup_component(hass, "homeassistant", {})
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    await add(
        hass,
        service=service,
        data={"entity_id": ["switch.heater", "switch.lamp"]},
        **{"in": 5},
    )

    await advance(timedelta(minutes=5))

    assert lamp.times_turned_off == 1
    assert [e.data["error"] for e in ran] == ["switch.heater is unavailable"]


async def test_services_for_unavailable_entities_do_not_wait(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    plugs: tuple[Plug, Plug],
) -> None:
    """Reloading the integration of an offline device runs at the due time."""
    await setup_later()
    reload = async_mock_service(hass, "homeassistant", "reload_config_entry")
    ran = async_capture_events(hass, EVENT_RAN)
    await add(
        hass,
        entity_id="switch.heater",
        service="homeassistant.reload_config_entry",
        **{"in": 5},
    )

    await advance(timedelta(minutes=5))

    assert len(reload) == 1
    assert [e.data["success"] for e in ran] == [True]
