import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto("http://localhost:3800/introduction", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const dump = await page.evaluate(() => {
    const toc = document.querySelector("#table-of-contents-content")?.closest("nav") || document.querySelector("nav[aria-label='On this page']");
    if (!toc) return "NO TOC FOUND";
    const s = window.getComputedStyle(toc);
    const parent = toc.parentElement;
    const ps = parent ? window.getComputedStyle(parent) : null;
    return {
      tocClass: toc.className,
      tocStyle: {
        position: s.position,
        top: s.top,
        height: s.height,
        maxHeight: s.maxHeight,
        marginTop: s.marginTop,
        paddingTop: s.paddingTop,
        alignSelf: s.alignSelf,
      },
      parentTag: parent?.tagName,
      parentClass: parent?.className,
      parentStyle: ps ? {
        display: ps.display,
        alignItems: ps.alignItems,
        justifyContent: ps.justifyContent,
        position: ps.position,
        height: ps.height,
      } : null,
      tocRect: toc.getBoundingClientRect(),
    };
  });

  console.log("TOC DUMP AT Y=0:", JSON.stringify(dump, null, 2));

  // Now scroll 100, 200, 500, 1000
  for (const y of [100, 200, 500, 1000]) {
    await page.evaluate((scroll) => window.scrollTo(0, scroll), y);
    await page.waitForTimeout(200);
    const pos = await page.evaluate(() => {
      const toc = document.querySelector("nav[aria-label='On this page']");
      const r = toc?.getBoundingClientRect();
      const firstLi = toc?.querySelector("li")?.getBoundingClientRect();
      const h2Btn = toc?.querySelector("button")?.getBoundingClientRect();
      return {
        tocTop: r?.top,
        tocHeight: r?.height,
        h2BtnTop: h2Btn?.top,
        firstLiTop: firstLi?.top,
      };
    });
    console.log(`SCROLL ${y}px:`, pos);
  }

  await browser.close();
}

run().catch(console.error);
