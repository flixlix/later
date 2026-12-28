# PROTOTYPE: quick scheduling

Throwaway. Not shipped, not tested, not bundled into the card.

**Question:** which layout lets someone schedule "heating on, tomorrow 05:00, once" in under 10 seconds?

**Round 1:** a bottom sheet (A), an hour grid (B) and a typed sentence (C). A was picked. B and C are in the first commit of this branch.

**Round 2, here:** A with Home Assistant's `ha-entity-picker`, limited to `entities` in the card config, and a desktop dialog with typed time fields. `#a` is the prototype, `#now` the real card.

```yaml
type: custom:later-card
entities:
  - climate.heating
  - switch.water_heater
```

On this page `ha-entity-picker` is a stand-in modelled on Home Assistant 2026.10; in Home Assistant the same tag is the real one. Everything is in memory. The last active mode and temperature are fixtures: Home Assistant does not deliver them yet.

```bash
pnpm prototype
```
