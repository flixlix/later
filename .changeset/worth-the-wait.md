---
"later-card": patch
---

feat: a schedule whose device is unavailable when it is due waits for it for up to 10 minutes and runs once it is back. If it stays away, the run is reported as failed; before, it was reported as done although nothing happened.
