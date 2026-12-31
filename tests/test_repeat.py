"""Repeating schedules: they stay pending and run again at the same clock time."""

from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_capture_events,
    async_mock_service,
)

from custom_components.later.const import DOMAIN, EVENT_RAN

from .common import add, stored

type Advance = Callable[[timedelta | datetime], Awaitable[None]]
type Setup = Callable[[], Awaitable[MockConfigEntry]]

NOW = datetime(2026, 11, 21, 18, 0, tzinfo=dt_util.UTC)  # 19:00 in Berlin


@pytest.fixture(autouse=True)
async def frozen(freezer: FrozenDateTimeFactory, time_zone: None) -> None:
    """Start every test at NOW, in Berlin."""
    freezer.move_to(NOW)


def due_times(hass_storage: dict[str, Any]) -> list[str]:
    """When the stored schedules are due."""
    return [schedule["run_at"] for schedule in stored(hass_storage)]


@pytest.mark.parametrize("repeat", ["daily", "weekly"])
async def test_runs_again_at_the_same_time(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
    repeat: str,
) -> None:
    """After each run the same schedule is pending for the next day or week."""
    days = {"daily": 1, "weekly": 7}[repeat]
    await setup_later()
    hass.states.async_set("switch.heater", "on")
    calls = async_mock_service(hass, "switch", "turn_off")
    schedule = await add(
        hass, entity_id="switch.heater", action="turn_off", at="20:00", repeat=repeat
    )
    due = dt_util.parse_datetime(schedule["run_at"], raise_on_error=True)

    for run in range(1, 4):
        await advance(due + timedelta(days=days * (run - 1)))
        assert len(calls) == run
        assert stored(hass_storage) == [
            {**schedule, "run_at": (due + timedelta(days=days * run)).isoformat()}
        ]


async def test_missed_runs_are_made_up_once(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    freezer: FrozenDateTimeFactory,
    hass_storage: dict[str, Any],
) -> None:
    """Down for three due times: one late run after startup, then back to the usual time."""
    entry = await setup_later()
    hass.states.async_set("switch.heater", "on")
    calls = async_mock_service(hass, "switch", "turn_off")
    ran = async_capture_events(hass, EVENT_RAN)
    await add(
        hass, entity_id="switch.heater", action="turn_off", at="20:00", repeat="daily"
    )
    assert await hass.config_entries.async_unload(entry.entry_id)
    freezer.move_to(NOW + timedelta(days=2, hours=2))
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await advance(timedelta(seconds=11))

    assert len(calls) == 1
    assert [event.data["late"] for event in ran] == [True]
    assert due_times(hass_storage) == ["2026-11-24T19:00:00+00:00"]


async def test_keeps_the_clock_time_across_daylight_saving(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    freezer: FrozenDateTimeFactory,
    hass_storage: dict[str, Any],
) -> None:
    """20:00 stays 20:00 when the clocks change on 29 March 2026."""
    freezer.move_to(datetime(2026, 3, 28, 12, 0, tzinfo=dt_util.UTC))
    await setup_later()
    async_mock_service(hass, "switch", "turn_off")
    await add(hass, service="switch.turn_off", at="20:00", repeat="daily")
    assert due_times(hass_storage) == ["2026-03-28T19:00:00+00:00"]

    await advance(datetime(2026, 3, 28, 19, 0, tzinfo=dt_util.UTC))

    assert due_times(hass_storage) == ["2026-03-29T18:00:00+00:00"]


async def test_skips_a_day_without_that_clock_time(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    freezer: FrozenDateTimeFactory,
    hass_storage: dict[str, Any],
) -> None:
    """02:30 does not exist on 29 March 2026 in Berlin; the 30th is again at 02:30."""
    freezer.move_to(datetime(2026, 3, 27, 12, 0, tzinfo=dt_util.UTC))
    await setup_later()
    async_mock_service(hass, "switch", "turn_off")
    await add(hass, service="switch.turn_off", at="02:30", repeat="daily")

    await advance(datetime(2026, 3, 28, 1, 30, tzinfo=dt_util.UTC))

    assert due_times(hass_storage) == ["2026-03-30T00:30:00+00:00"]


async def test_run_now_is_an_extra_run(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
) -> None:
    """`run_now` leaves the due time of a repeating schedule alone."""
    await setup_later()
    calls = async_mock_service(hass, "switch", "turn_off")
    schedule = await add(hass, service="switch.turn_off", at="20:00", repeat="daily")

    await hass.services.async_call(
        DOMAIN, "run_now", {"id": schedule["id"]}, blocking=True
    )
    assert len(calls) == 1
    assert stored(hass_storage) == [schedule]

    await advance(NOW + timedelta(hours=1))
    assert len(calls) == 2


async def test_cancel_stops_repeating(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
) -> None:
    """Cancelled after its first run, it does not run again."""
    await setup_later()
    calls = async_mock_service(hass, "switch", "turn_off")
    schedule = await add(hass, service="switch.turn_off", at="20:00", repeat="daily")
    await advance(NOW + timedelta(hours=1))

    await hass.services.async_call(
        DOMAIN, "cancel", {"id": schedule["id"]}, blocking=True
    )
    await advance(timedelta(days=1))

    assert len(calls) == 1
    assert stored(hass_storage) == []


async def test_a_failed_run_does_not_stop_it(
    hass: HomeAssistant,
    setup_later: Setup,
    advance: Advance,
    hass_storage: dict[str, Any],
) -> None:
    """A missing service fails that run only; the next one is still pending."""
    await setup_later()
    ran = async_capture_events(hass, EVENT_RAN)
    await add(hass, service="switch.turn_off", at="20:00", repeat="daily")

    await advance(NOW + timedelta(hours=1))

    assert [event.data["success"] for event in ran] == [False]
    assert due_times(hass_storage) == ["2026-11-22T19:00:00+00:00"]
