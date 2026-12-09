import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });
  const page = await browser.newPage();
  const consoleMessages = [];
  page.on("console", msg => consoleMessages.push({ type: msg.type(), text: msg.text() }));
  page.on("pageerror", err => consoleMessages.push({ type: "pageerror", text: err.message }));

  await page.goto("http://localhost:3888/", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  // Check nextjs toast / error overlay
  const issueText = await page.evaluate(() => {
    const el = document.querySelector("nextjs-portal, [data-nextjs-dialog-overlay], button[aria-label*='issue'], div[class*='issue']");
    return el ? el.outerHTML : null;
  });

  console.log("Console Messages:\n", JSON.stringify(consoleMessages, null, 2));
  console.log("Issue element:\n", issueText);

  await browser.close();
}

run().catch(console.error);
