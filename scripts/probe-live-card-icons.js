import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  await page.goto("https://docs.swiv.xyz/", { waitUntil: "domcontentloaded", timeout: 25000 });
  await page.waitForTimeout(2000);

  const card = await page.evaluate(() => {
    // Look only inside elements after the banner image
    const banner = document.querySelector("img[alt*='Banner'], img[src*='banner']");
    if (!banner) return "No banner";
    let cur = banner.parentElement;
    while (cur && !cur.querySelector("h2 + p")) {
      cur = cur.parentElement;
    }
    // Find all cards
    const cards = Array.from(document.querySelectorAll("[data-component-part*='card'], .card, [class*='card-content']"));
    return cards.map(c => ({
      tag: c.tagName,
      part: c.getAttribute("data-component-part"),
      class: c.className,
      html: c.outerHTML.slice(0, 300)
    }));
  });

  console.log("Card parts found:\n", JSON.stringify(card, null, 2));
  await browser.close();
}

run().catch(console.error);
