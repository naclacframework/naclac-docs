import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function testScroll() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto("http://localhost:3800/introduction", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);

  // 1. Hover on left sidebar and scroll wheel
  console.log("Hovering on sidebar...");
  const sidebar = await page.$("#sidebar-content");
  const sBox = await sidebar.boundingBox();
  await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + 200);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);

  const afterSidebarWheel = await page.evaluate(() => {
    return {
      windowScrollY: window.scrollY,
      sidebarScrollTop: document.querySelector("#sidebar-content")?.scrollTop,
    };
  });
  console.log("After sidebar wheel:", afterSidebarWheel);

  // 2. Hover on main content and scroll wheel
  console.log("Hovering on main page...");
  const main = await page.$("#content-area");
  const mBox = await main.boundingBox();
  await page.mouse.move(mBox.x + mBox.width / 2, mBox.y + 200);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(300);

  const afterMainWheel = await page.evaluate(() => {
    const s = document.querySelector("#sidebar-content");
    const t = document.querySelector("#content-side-layout");
    return {
      windowScrollY: window.scrollY,
      sidebarTop: s?.getBoundingClientRect().top,
      tocTop: t?.getBoundingClientRect().top,
    };
  });
  console.log("After main wheel:", afterMainWheel);

  await browser.close();
}

testScroll().catch(console.error);
