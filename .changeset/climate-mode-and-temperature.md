---
"later-card": patch
---

fix: `climate.set_temperature` with an `hvac_mode` also switches on climate devices whose integration ignores the mode: Later sets the mode first, then the temperature.
