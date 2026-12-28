"""The mode and target temperature each climate entity last ran with."""

from collections.abc import Callable
from typing import TypedDict

from homeassistant.components.climate import (
    ATTR_TEMPERATURE,
    DOMAIN as CLIMATE_DOMAIN,
    HVACMode,
)
from homeassistant.core import (
    CALLBACK_TYPE,
    Event,
    EventStateChangedData,
    HomeAssistant,
    State,
    callback,
)
from homeassistant.helpers.event import TrackStates, async_track_state_change_filtered
from homeassistant.helpers.storage import Store

from .const import LAST_ACTIVE_SAVE_DELAY, LAST_ACTIVE_STORAGE_KEY, STORAGE_VERSION

ACTIVE_MODES = frozenset(HVACMode) - {HVACMode.OFF}


class LastActive(TypedDict):
    """Mirrored by `LastActive` in packages/later-card."""

    hvac_mode: str
    temperature: float | None


class LastActiveClimates:
    """Remembers climate entities while they run, so switching one on can offer the same again."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Bind to the storage file."""
        self._hass = hass
        self._store: Store[dict[str, LastActive]] = Store(
            hass, STORAGE_VERSION, LAST_ACTIVE_STORAGE_KEY
        )
        self._climates: dict[str, LastActive] = {}
        self._listeners: set[Callable[[], None]] = set()

    async def async_load(self) -> None:
        """Read what was remembered before the restart."""
        self._climates = await self._store.async_load() or {}

    @callback
    def async_start(self) -> CALLBACK_TYPE:
        """Remember what runs now and follow changes; returns the stop callback."""
        for state in self._hass.states.async_all(CLIMATE_DOMAIN):
            self._remember(state)
        return async_track_state_change_filtered(
            self._hass, TrackStates(False, set(), {CLIMATE_DOMAIN}), self._changed
        ).async_remove

    @callback
    def async_subscribe(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Call `listener` after every change; returns the unsubscribe callback."""
        self._listeners.add(listener)
        return lambda: self._listeners.discard(listener)

    def by_entity(self) -> dict[str, LastActive]:
        """Last active mode and temperature by entity id."""
        return dict(self._climates)

    @callback
    def _changed(self, event: Event[EventStateChangedData]) -> None:
        if state := event.data["new_state"]:
            self._remember(state)

    @callback
    def _remember(self, state: State) -> None:
        if state.state not in ACTIVE_MODES:
            return
        old = self._climates.get(state.entity_id)
        temperature = state.attributes.get(ATTR_TEMPERATURE)
        if temperature is None and old:
            temperature = old["temperature"]
        new: LastActive = {"hvac_mode": state.state, "temperature": temperature}
        if new == old:
            return
        self._climates[state.entity_id] = new
        self._store.async_delay_save(self.by_entity, LAST_ACTIVE_SAVE_DELAY)
        for listener in list(self._listeners):
            listener()
