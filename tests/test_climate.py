"""Climate entities: mode and temperature together, and what they last ran with."""

from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_mock_service,
)
from pytest_homeassistant_custom_component.typing import WebSocketGenerator

from .common import add

type Advance = Callable[[timedelta | datetime], Awaitable[None]]
type Setup = Callable[[], Awaitable[MockConfigEntry]]


@pytest.fixture(autouse=True)
def frozen(freezer: FrozenDateTimeFactory) -> None:
    """Start every test at a fixed moment."""
    freezer.move_to(datetime(2026, 11, 21, 18, 0, tzinfo=dt_util.UTC))


async def test_mode_is_set_before_the_temperature(
    hass: HomeAssistant, setup_later: Setup, advance: Advance
) -> None:
    """A device that ignores the mode in `set_temperature` still switches on."""
    await setup_later()
    order: list[str] = []
    hass.states.async_set("climate.heating", "heat")
    set_mode = async_mock_service(hass, "climate", "set_hvac_mode")
    set_temperature = async_mock_service(hass, "climate", "set_temperature")

    @callback
    def record(event: Event) -> None:
        if event.data["domain"] == "climate":
            order.append(event.data["service"])

    hass.bus.async_listen("call_service", record)
    await add(
        hass,
        entity_id="climate.heating",
        service="climate.set_temperature",
        data={"hvac_mode": "heat", "temperature": 21},
        **{"in": 5},
    )

    await advance(timedelta(minutes=5, seconds=1))

    assert order == ["set_hvac_mode", "set_temperature"]
    assert set_mode[0].data == {"entity_id": "climate.heating", "hvac_mode": "heat"}
    assert set_temperature[0].data["temperature"] == 21


async def test_temperature_alone_leaves_the_mode(
    hass: HomeAssistant, setup_later: Setup, advance: Advance
) -> None:
    """Without a mode only the temperature is set."""
    await setup_later()
    hass.states.async_set("climate.heating", "heat")
    set_mode = async_mock_service(hass, "climate", "set_hvac_mode")
    set_temperature = async_mock_service(hass, "climate", "set_temperature")
    await add(
        hass,
        entity_id="climate.heating",
        service="climate.set_temperature",
        data={"temperature": 17},
        **{"in": 5},
    )

    await advance(timedelta(minutes=5, seconds=1))

    assert set_mode == []
    assert len(set_temperature) == 1


@pytest.mark.usefixtures("time_zone")
@pytest.mark.parametrize(
    ("service", "data", "name"),
    [
        (
            "set_temperature",
            {"hvac_mode": "heat", "temperature": 20.5},
            "Heating: heat to 20.5° at 20:00",
        ),
        ("set_hvac_mode", {"hvac_mode": "fan_only"}, "Heating: fan only at 20:00"),
        ("set_hvac_mode", {"hvac_mode": "off"}, "Heating: turn off at 20:00"),
        ("set_temperature", {"temperature": 17}, "Heating: set temperature at 20:00"),
    ],
)
async def test_default_name_says_mode_and_temperature(
    hass: HomeAssistant,
    setup_later: Setup,
    service: str,
    data: dict[str, Any],
    name: str,
) -> None:
    """The default name reads like the action."""
    await setup_later()
    hass.states.async_set("climate.heating", "off", {"friendly_name": "Heating"})

    schedule = await add(
        hass,
        entity_id="climate.heating",
        service=f"climate.{service}",
        data=data,
        at="20:00",
    )

    assert schedule["name"] == name


async def test_subscription_carries_the_last_active_mode(
    hass: HomeAssistant, setup_later: Setup, hass_ws_client: WebSocketGenerator
) -> None:
    """Switching off keeps the mode and temperature the entity ran with."""
    hass.states.async_set("climate.heating", "heat", {"temperature": 21})
    await setup_later()
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "later/subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"] == {
        "type": "list",
        "schedules": [],
        "last_active": {"climate.heating": {"hvac_mode": "heat", "temperature": 21}},
    }

    hass.states.async_set("climate.heating", "heat", {"temperature": 22.5})
    hass.states.async_set("climate.heating", "off", {"temperature": 7})
    hass.states.async_set("climate.heating", "unavailable")

    assert (await client.receive_json())["event"] == {
        "type": "last_active",
        "schedules": [],
        "last_active": {"climate.heating": {"hvac_mode": "heat", "temperature": 22.5}},
    }
    await client.send_json_auto_id({"type": "later/list"})
    assert (await client.receive_json())["type"] == "result"


async def test_last_active_mode_survives_a_restart(
    hass: HomeAssistant,
    setup_later: Setup,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
) -> None:
    """What an entity ran with is known after a restart, even while it is off."""
    entry = await setup_later()
    hass.states.async_set("climate.office", "cool", {"temperature": 23})
    await hass.async_block_till_done()
    freezer.tick(timedelta(minutes=1))
    async_fire_time_changed(hass, dt_util.utcnow())
    await hass.async_block_till_done()
    hass.states.async_set("climate.office", "off")

    assert await hass.config_entries.async_reload(entry.entry_id)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "later/subscribe"})
    await client.receive_json()

    assert (await client.receive_json())["event"]["last_active"] == {
        "climate.office": {"hvac_mode": "cool", "temperature": 23}
    }
