import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("https://docs.swiv.xyz/", { waitUntil: "domcontentloaded", timeout: 25000 });
  await page.waitForTimeout(2000);

  const headerButtons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("header button, header a")).map(el => ({
      tag: el.tagName,
      id: el.id,
      ariaLabel: el.getAttribute("aria-label"),
      className: el.className,
      html: el.outerHTML.slice(0, 200)
    }));
  });

  console.log("Live Mobile Header Buttons:\n", JSON.stringify(headerButtons, null, 2));
  await browser.close();
}

run().catch(console.error);
