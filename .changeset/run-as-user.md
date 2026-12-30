---
"later-card": patch
---

fix: a schedule runs with the permissions of the user who created or last edited it, so it can no longer be used to run actions only admins may call. Schedules from automations and existing ones run as before.
