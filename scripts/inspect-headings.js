import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto("http://localhost:3800/introduction", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);

  const headings = await page.evaluate(() => {
    return Array.from(document.querySelectorAll("h1, h2, h3, h4")).map(h => ({
      tag: h.tagName,
      id: h.id,
      text: h.textContent,
      parentTag: h.parentElement?.tagName,
      parentClass: h.parentElement?.className,
    }));
  });

  console.log("HEADINGS ON 3800/introduction:", headings);
  await browser.close();
}

run().catch(console.error);
