import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const naclacPages = [
    "/introduction",
    "/installation",
    "/quickstart",
    "/concepts/execution-modes",
    "/concepts/workspace-structure",
    "/guides/defining-instructions",
    "/cli/overview",
  ];

  for (const p of naclacPages) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto("http://localhost:3800" + p, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    const check = await page.evaluate(() => {
      const toc = document.querySelector("#table-of-contents-content")?.closest("nav") || document.querySelector("nav[aria-label='On this page']");
      const sidebar = document.querySelector("#sidebar-content");
      const main = document.querySelector("#content-area");
      return {
        hasToc: !!toc,
        tocTop0: toc?.getBoundingClientRect().top,
        mainHeight: main?.getBoundingClientRect().height,
      };
    });

    if (check.hasToc) {
      await page.evaluate(() => window.scrollTo(0, 500));
      await page.waitForTimeout(200);

      const after = await page.evaluate(() => {
        const toc = document.querySelector("#table-of-contents-content")?.closest("nav") || document.querySelector("nav[aria-label='On this page']");
        return {
          tocTop500: toc?.getBoundingClientRect().top,
          scrollY: window.scrollY,
        };
      });

      console.log(`PAGE ${p}: initialTop=${check.tocTop0}, after500=${after.tocTop500}, scrollY=${after.scrollY}`);
    } else {
      console.log(`PAGE ${p}: NO TOC`);
    }

    await page.close();
  }

  await browser.close();
}

run().catch(console.error);
