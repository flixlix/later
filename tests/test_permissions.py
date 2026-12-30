"""A schedule runs with the permissions of the user who created or last edited it."""

from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.auth.models import User
from homeassistant.core import Context, HomeAssistant, ServiceCall
from homeassistant.helpers.service import async_register_admin_service
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
)
from pytest_homeassistant_custom_component.typing import (
    MockHAClientWebSocket,
    WebSocketGenerator,
)

from custom_components.later.const import DOMAIN, EVENT_RAN

from .common import add, stored

type Advance = Callable[[timedelta | datetime], Awaitable[None]]
type Setup = Callable[[], Awaitable[MockConfigEntry]]

ADMIN_ACTION = "test.admin_only"


@pytest.fixture(autouse=True)
def frozen(freezer: FrozenDateTimeFactory) -> None:
    """Start every test at a fixed moment."""
    freezer.move_to(datetime(2026, 11, 21, 18, 0, tzinfo=dt_util.UTC))


def register_admin_action(hass: HomeAssistant) -> list[ServiceCall]:
    """Register an action only admins may run; returns the calls that reached it."""
    calls: list[ServiceCall] = []
    async_register_admin_service(hass, "test", "admin_only", calls.append)
    return calls


async def send(client: MockHAClientWebSocket, **message: Any) -> dict[str, Any]:
    """Send a websocket command and return its result."""
    await client.send_json_auto_id(message)
    response = await client.receive_json()
    assert response["success"], response
    return response["result"]


async def test_card_schedule_of_a_non_admin_cannot_run_admin_actions(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """The run fails as Unauthorized, as calling the action directly would."""
    admin_calls = register_admin_action(hass)
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await send(client, type="later/add", service=ADMIN_ACTION, **{"in": 1})

    await advance(timedelta(minutes=1))

    assert admin_calls == []
    assert [(run.data["success"], run.data["error"]) for run in ran] == [
        (False, "Unauthorized")
    ]


async def test_service_schedule_of_a_non_admin_cannot_run_admin_actions(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_read_only_user: User,
) -> None:
    """`later.add` called by a user is held to that user's permissions."""
    admin_calls = register_admin_action(hass)
    await setup_later()
    await hass.services.async_call(
        DOMAIN,
        "add",
        {"service": ADMIN_ACTION, "in": 1},
        blocking=True,
        context=Context(user_id=hass_read_only_user.id),
    )

    await advance(timedelta(minutes=1))

    assert admin_calls == []


async def test_admin_schedule_runs_as_that_admin(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_ws_client: WebSocketGenerator,
    hass_admin_user: User,
) -> None:
    """Every run of a repeating schedule is made as the admin who created it."""
    admin_calls = register_admin_action(hass)
    await setup_later()
    client = await hass_ws_client(hass)
    await send(
        client, type="later/add", service=ADMIN_ACTION, repeat="daily", **{"in": 1}
    )

    await advance(timedelta(minutes=1))
    await advance(timedelta(days=1))

    assert [call.context.user_id for call in admin_calls] == [hass_admin_user.id] * 2


async def test_editing_takes_over_the_schedule(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """A non-admin cannot put an admin action into an admin's schedule."""
    admin_calls = register_admin_action(hass)
    await setup_later()
    admin = await hass_ws_client(hass)
    schedule = await send(
        admin, type="later/add", service="switch.turn_off", **{"in": 1}
    )
    non_admin = await hass_ws_client(hass, hass_read_only_access_token)
    await send(
        non_admin,
        type="later/update",
        schedule_id=schedule["id"],
        service=ADMIN_ACTION,
        **{"in": 1},
    )

    await advance(timedelta(minutes=1))

    assert admin_calls == []


async def test_schedule_of_a_deleted_user_does_not_run(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_admin_user: User,
) -> None:
    """Removing a user takes their permissions away from their schedules too."""
    admin_calls = register_admin_action(hass)
    await setup_later()
    await hass.services.async_call(
        DOMAIN,
        "add",
        {"service": ADMIN_ACTION, "in": 1},
        blocking=True,
        context=Context(user_id=hass_admin_user.id),
    )
    await hass.auth.async_remove_user(hass_admin_user)

    await advance(timedelta(minutes=1))

    assert admin_calls == []


async def test_schedule_without_a_user_runs_as_home_assistant(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
) -> None:
    """An automation has no user; its schedules may run any action."""
    admin_calls = register_admin_action(hass)
    await setup_later()
    await add(hass, service=ADMIN_ACTION, **{"in": 1})

    await advance(timedelta(minutes=1))

    assert [call.context.user_id for call in admin_calls] == [None]


async def test_schedule_stored_before_users_were_recorded_still_runs(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
) -> None:
    """A 1.2 storage file keeps working; its schedules have no user."""
    admin_calls = register_admin_action(hass)
    now = dt_util.utcnow()
    hass_storage["later.storage"] = {
        "version": 1,
        "minor_version": 2,
        "key": "later.storage",
        "data": {
            "schedules": [
                {
                    "id": "a1b2c3d4",
                    "name": "Admin only",
                    "run_at": (now + timedelta(minutes=5)).isoformat(),
                    "created_at": now.isoformat(),
                    "service": ADMIN_ACTION,
                    "data": {},
                    "entity_id": None,
                    "repeat": "daily",
                    "source": "card",
                }
            ]
        },
    }
    await setup_later()

    await advance(timedelta(minutes=5))

    assert len(admin_calls) == 1
    assert [schedule["user_id"] for schedule in stored(hass_storage)] == [None]
