# PROTOTYPE: quick scheduling on a phone

Throwaway. Not shipped, not tested, not bundled into the card.

**Question:** which layout lets someone schedule "heating on, tomorrow 05:00, once" from a phone in under 10 seconds?

Three variants and the real card, on one mock dashboard, switchable from the bottom bar (or `#now`, `#a`, `#b`, `#c`):

| Key | Variant   | Idea                                                                 |
| --- | --------- | -------------------------------------------------------------------- |
| now | Today     | The real `later-card`, unchanged                                     |
| a   | Sheet     | One bottom sheet: device, mode, day and time wheel, one big button   |
| b   | Hour grid | No dialog: tap a device, tap an hour, done; undo or fine-tune after  |
| c   | Sentence  | One text field: "heating on tomorrow 5"; chips complete the sentence |

The bar measures touches and seconds from the first touch until the schedule exists, and shows the `later/add` payload. Everything is in memory. The last active mode and temperature are fixtures: Home Assistant does not deliver them yet.

```bash
pnpm prototype
```
