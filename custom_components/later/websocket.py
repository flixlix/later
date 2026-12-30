"""Websocket API the card uses: list, add, update, cancel and subscribe."""

from typing import TYPE_CHECKING, Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
import voluptuous as vol

from .const import (
    DOMAIN,
    SOURCE_CARD,
    WS_ADD,
    WS_CANCEL,
    WS_LIST,
    WS_SUBSCRIBE,
    WS_UPDATE,
)
from .schedules import ScheduleChange
from .schema import ADD_FIELDS, ADD_SCHEMA

if TYPE_CHECKING:
    from . import LaterData


@callback
def async_register_websocket(hass: HomeAssistant) -> None:
    """Register the `later/*` commands."""
    websocket_api.async_register_command(hass, websocket_list)
    websocket_api.async_register_command(hass, websocket_add)
    websocket_api.async_register_command(hass, websocket_update)
    websocket_api.async_register_command(hass, websocket_cancel)
    websocket_api.async_register_command(hass, websocket_subscribe)


def _loaded(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg_id: int
) -> LaterData | None:
    """The runtime of the loaded Later entry; sends `not_loaded` when there is none."""
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        connection.send_error(
            msg_id, "not_loaded", "The Later integration is installed but not set up"
        )
        return None
    data: LaterData = entries[0].runtime_data
    return data


@websocket_api.websocket_command({vol.Required("type"): WS_LIST})
@callback
def websocket_list(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """All pending schedules, soonest first."""
    if later := _loaded(hass, connection, msg["id"]):
        connection.send_result(msg["id"], later.schedules.list())


@websocket_api.websocket_command({vol.Required("type"): WS_ADD, **ADD_FIELDS})
@websocket_api.async_response
async def websocket_add(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Create a schedule; same fields as the `later.add` service."""
    if not (later := _loaded(hass, connection, msg["id"])):
        return
    request = {key: value for key, value in msg.items() if key not in ("id", "type")}
    try:
        validated = ADD_SCHEMA(request)
    except vol.Invalid as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    try:
        schedule = await later.schedules.async_create(
            validated, source=SOURCE_CARD, user_id=connection.user.id
        )
    except HomeAssistantError as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"], schedule)


@websocket_api.websocket_command(
    {vol.Required("type"): WS_UPDATE, vol.Required("schedule_id"): str, **ADD_FIELDS}
)
@websocket_api.async_response
async def websocket_update(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Replace a pending schedule; the fields of `later/add` plus `schedule_id`."""
    if not (later := _loaded(hass, connection, msg["id"])):
        return
    request = {
        key: value
        for key, value in msg.items()
        if key not in ("id", "type", "schedule_id")
    }
    try:
        validated = ADD_SCHEMA(request)
    except vol.Invalid as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    if later.schedules.get(msg["schedule_id"]) is None:
        connection.send_error(
            msg["id"],
            websocket_api.ERR_NOT_FOUND,
            f"No pending schedule with id {msg['schedule_id']}",
        )
        return
    try:
        schedule = await later.schedules.async_update(
            msg["schedule_id"], validated, user_id=connection.user.id
        )
    except HomeAssistantError as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"], schedule)


@websocket_api.websocket_command(
    {vol.Required("type"): WS_CANCEL, vol.Required("schedule_id"): str}
)
@websocket_api.async_response
async def websocket_cancel(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Delete a schedule without running it (`schedule_id`: `id` is the message id)."""
    if not (later := _loaded(hass, connection, msg["id"])):
        return
    try:
        schedule = await later.schedules.async_cancel(msg["schedule_id"])
    except HomeAssistantError as err:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, str(err))
        return
    connection.send_result(msg["id"], schedule)


@websocket_api.websocket_command({vol.Required("type"): WS_SUBSCRIBE})
@callback
def websocket_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Push the pending list and last active climates now and after every change."""
    if not (later := _loaded(hass, connection, msg["id"])):
        return

    @callback
    def forward(change: ScheduleChange) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], change))

    @callback
    def forward_last_active() -> None:
        connection.send_message(
            websocket_api.event_message(msg["id"], pending("last_active"))
        )

    def pending(event_type: str) -> dict[str, Any]:
        return {
            "type": event_type,
            "schedules": later.schedules.list(),
            "last_active": later.last_active.by_entity(),
        }

    unsubscribe_schedules = later.schedules.async_subscribe(forward)
    unsubscribe_last_active = later.last_active.async_subscribe(forward_last_active)

    @callback
    def unsubscribe() -> None:
        unsubscribe_schedules()
        unsubscribe_last_active()

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    connection.send_message(websocket_api.event_message(msg["id"], pending("list")))
