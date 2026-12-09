import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto("https://naclac-6cf8947d.mintlify.site/introduction", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  const data = await page.evaluate(() => {
    const toc = Array.from(document.querySelectorAll("nav")).find(n => n.textContent?.includes("On this page"));
    const tocWrapper = toc?.closest("div[id*='layout'], aside, div.sticky, div.fixed") || toc?.parentElement;
    const sidebar = document.querySelector("#sidebar-content");
    const main = document.querySelector("#content-area") || document.querySelector("main");

    const getEl = (el) => {
      if (!el) return null;
      const s = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        id: el.id,
        className: el.className,
        position: s.position,
        top: s.top,
        left: s.left,
        right: s.right,
        width: s.width,
        height: s.height,
        rect: { x: r.x, y: r.y, width: r.width, height: r.height, top: r.top, right: r.right, left: r.left },
      };
    };

    return {
      sidebar: getEl(sidebar),
      toc: getEl(toc),
      tocWrapper: getEl(tocWrapper),
      main: getEl(main),
      html: tocWrapper?.outerHTML.slice(0, 500),
    };
  });

  console.log("LIVE NACLAC ON 1920x1080:", JSON.stringify(data, null, 2));

  // Now scroll 500px and check rects
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => {
    const toc = Array.from(document.querySelectorAll("nav")).find(n => n.textContent?.includes("On this page"));
    const sidebar = document.querySelector("#sidebar-content");
    return {
      sidebarRect: sidebar?.getBoundingClientRect(),
      tocRect: toc?.getBoundingClientRect(),
    };
  });
  console.log("AFTER SCROLL 500px:", JSON.stringify(after, null, 2));

  await browser.close();
}

run().catch(console.error);
