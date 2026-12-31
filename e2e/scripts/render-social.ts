import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const icon = await readFile(`${root}docs/brand/icon.svg`, "utf8");
const font = await readFile(
  `${root}apps/web/node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2`,
  "base64"
);

const html = `<style>
  @font-face { font-family: Grotesk; font-weight: 400 900; src: url(data:font/woff2;base64,${font}); }
  body { margin: 0; width: 1200px; height: 630px; box-sizing: border-box; padding: 84px 88px;
    display: flex; flex-direction: column; justify-content: space-between;
    background: #f6f8f6; color: #1a1d21; font-family: Grotesk; }
  header { display: flex; align-items: center; gap: 24px; font-size: 44px; font-weight: 600; letter-spacing: -0.02em; }
  header svg { width: 88px; height: 88px; }
  h1 { margin: 0; font-size: 88px; white-space: nowrap; line-height: 1.08; font-weight: 600; letter-spacing: -0.035em; }
  s { position: relative; display: inline-block; text-decoration: none; color: #6a6f76; }
  s::after { content: ""; position: absolute; inset: 56% -0.06em auto; height: 0.08em; border-radius: 1em; background: #f79321; }
  p { margin: 0; font-size: 34px; color: #55595f; }
</style>
<header>${icon}Later</header>
<h1><s>Do it later.</s><br>Let Home Assistant do it.</h1>
<p>Schedule an action once, from your dashboard. Then it’s gone.</p>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${root}apps/web/public/social.png` });
await browser.close();
