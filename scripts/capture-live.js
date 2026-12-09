import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

const OUT_DIR = "C:\\Users\\hp\\.gemini\\antigravity-ide\\brain\\e82e7d9f-f270-4482-bfd6-b85d736211ae\\scratch\\screenshots";
fs.mkdirSync(OUT_DIR, { recursive: true });

async function capture() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const darkContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
  });
  const lightContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });

  const swivDark = await darkContext.newPage();
  console.log("Navigating to Swiv live (dark)...");
  await swivDark.goto("https://docs.swiv.xyz/", { waitUntil: "networkidle" });
  await swivDark.screenshot({ path: path.join(OUT_DIR, "swiv-live-dark.png"), fullPage: false });

  const swivLight = await lightContext.newPage();
  console.log("Navigating to Swiv live (light)...");
  await swivLight.goto("https://docs.swiv.xyz/", { waitUntil: "networkidle" });
  await swivLight.screenshot({ path: path.join(OUT_DIR, "swiv-live-light.png"), fullPage: false });

  const naclacDark = await darkContext.newPage();
  console.log("Navigating to Naclac live (dark)...");
  await naclacDark.goto("https://naclac-6cf8947d.mintlify.site/", { waitUntil: "networkidle" });
  await naclacDark.screenshot({ path: path.join(OUT_DIR, "naclac-live-dark.png"), fullPage: false });

  const naclacLight = await lightContext.newPage();
  console.log("Navigating to Naclac live (light)...");
  await naclacLight.goto("https://naclac-6cf8947d.mintlify.site/", { waitUntil: "networkidle" });
  await naclacLight.screenshot({ path: path.join(OUT_DIR, "naclac-live-light.png"), fullPage: false });

  await browser.close();
  console.log("Screenshots captured successfully to", OUT_DIR);
}

capture().catch((err) => {
  console.error("Capture error:", err);
  process.exit(1);
});
