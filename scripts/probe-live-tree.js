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

  const tree = await page.evaluate(() => {
    const toc = document.querySelector("#table-of-contents-layout") || document.querySelector("#table-of-contents");
    const main = document.querySelector("#content-area");
    const sidebar = document.querySelector("#sidebar-content");
    
    // Find common ancestor of main and toc
    let p = toc?.parentElement;
    const tocAncestors = [];
    while (p && p !== document.body) {
      tocAncestors.push({
        tag: p.tagName,
        id: p.id,
        className: p.className,
        style: {
          display: window.getComputedStyle(p).display,
          position: window.getComputedStyle(p).position,
          width: window.getComputedStyle(p).width,
        }
      });
      p = p.parentElement;
    }

    return {
      tocParent: {
        tag: toc?.parentElement?.tagName,
        id: toc?.parentElement?.id,
        className: toc?.parentElement?.className,
        position: window.getComputedStyle(toc?.parentElement).position,
        top: window.getComputedStyle(toc?.parentElement).top,
        right: window.getComputedStyle(toc?.parentElement).right,
        width: window.getComputedStyle(toc?.parentElement).width,
      },
      tocAncestors,
    };
  });

  console.log("TREE:", JSON.stringify(tree, null, 2));
  await browser.close();
}

run().catch(console.error);
