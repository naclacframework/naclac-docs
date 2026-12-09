import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  await page.goto("https://docs.swiv.xyz/", { waitUntil: "domcontentloaded" });
  const info = await page.evaluate(() => {
    const feedback = document.querySelector("#feedback-thumbs-up");
    const container = feedback?.closest("div.flex")?.parentElement;
    const pagination = document.querySelector("a[href*='trading']");
    return {
      feedbackContainer: container?.outerHTML?.slice(0, 500),
      pagination: pagination?.parentElement?.outerHTML?.slice(0, 500),
    };
  });
  console.log("BOTTOM INFO:", JSON.stringify(info, null, 2));
  await browser.close();
})();
