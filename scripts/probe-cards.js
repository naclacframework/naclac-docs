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

  const cardDetails = await page.evaluate(() => {
    // Find all links containing 'trading'
    const cards = Array.from(document.querySelectorAll("a")).filter(a =>
      a.textContent.includes("Trading") || a.textContent.includes("FAQ")
    );

    return cards.map(c => ({
      href: c.getAttribute("href"),
      text: c.textContent.trim().slice(0, 50),
      html: c.outerHTML.slice(0, 350)
    }));
  });

  console.log(JSON.stringify(cardDetails, null, 2));
  await browser.close();
}

run().catch(console.error);
