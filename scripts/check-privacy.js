import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto("https://docs.swiv.xyz/privacy", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);

  const data = await page.evaluate(() => {
    const main = document.querySelector("#content-area");
    const toc = document.querySelector("#content-side-layout") || document.querySelector("nav[aria-label='On this page']");
    return {
      mainRect: main?.getBoundingClientRect(),
      tocPresent: !!toc,
      tocDisplay: toc ? window.getComputedStyle(toc).display : "none",
    };
  });

  console.log("PRIVACY ON LIVE SWIV:", JSON.stringify(data, null, 2));
  await browser.close();
}

run().catch(console.error);
