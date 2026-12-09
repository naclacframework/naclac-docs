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
  await page.waitForTimeout(1000);

  const initial = await page.evaluate(() => {
    const toc = document.querySelector("#table-of-contents-content") || document.querySelector("nav[aria-label='On this page']");
    const sidebar = document.querySelector("#sidebar-content");
    const main = document.querySelector("#content-area");
    const container = document.querySelector("#content-container");

    const getEl = (el) => {
      if (!el) return null;
      const s = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        className: el.className,
        position: s.position,
        top: s.top,
        height: s.height,
        overflow: s.overflow,
        rect: { top: r.top, left: r.left, width: r.width, height: r.height },
      };
    };

    return {
      container: getEl(container),
      sidebar: getEl(sidebar),
      toc: getEl(toc),
      main: getEl(main),
      tocHtml: toc ? toc.outerHTML.slice(0, 300) : "NO TOC",
    };
  });
  console.log("INITIAL POSITIONS ON 3800:", JSON.stringify(initial, null, 2));

  // Scroll 500px down
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(300);

  const afterScroll = await page.evaluate(() => {
    const toc = document.querySelector("#table-of-contents-content") || document.querySelector("nav[aria-label='On this page']");
    const sidebar = document.querySelector("#sidebar-content");
    const rToc = toc?.getBoundingClientRect();
    const rSidebar = sidebar?.getBoundingClientRect();
    return {
      sidebarTop: rSidebar?.top,
      tocTop: rToc?.top,
    };
  });
  console.log("AFTER SCROLL 500px ON 3800:", afterScroll);

  await browser.close();
}

run().catch(console.error);
