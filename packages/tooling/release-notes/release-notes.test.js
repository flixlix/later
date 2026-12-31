import { expect, it } from "vite-plus/test";
import { releaseNotes } from "./release-notes.js";

const changelog = `# later-card

## 0.1.1

### Patch Changes

- **Fix:** Cancelled schedules leave the list at once. ([#4](https://github.com/flixlix/later/pull/4))
- **New:** Chips for 15, 30 and 60 minutes.

## 0.1.0

### Patch Changes

- **New:** First release.
`;

const support = `# Support Me ❤️

If you like the changes, love Later and want to support my work, feel free to give me a coffee ☕️
❤️ [My Ko-Fi](https://ko-fi.com/flixlix)
❤️ [My GitHub Sponsors page](https://github.com/sponsors/flixlix)`;

it("groups this version's entries by category, then asks for support and links the previous release", () => {
  expect(releaseNotes({ changelog, version: "0.1.1", repo: "flixlix/later" })).toBe(
    `## ✨ New

- Chips for 15, 30 and 60 minutes.

## 🐛 Fixes

- Cancelled schedules leave the list at once. ([#4](https://github.com/flixlix/later/pull/4))

${support}

**Full Changelog**: https://github.com/flixlix/later/compare/v0.1.0...v0.1.1
`
  );
});

it("ends the first release with the support links, without a compare link", () => {
  expect(releaseNotes({ changelog, version: "0.1.0", repo: "flixlix/later" })).toBe(
    `## ✨ New\n\n- First release.\n\n${support}\n`
  );
});
