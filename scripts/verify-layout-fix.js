import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const tests = [
    { name: "Luma (Port 3800)", url: "http://localhost:3800/introduction" },
    { name: "Sequoia (Port 3888)", url: "http://localhost:3888/" },
  ];

  for (const t of tests) {
    console.log(`\n=================== TESTING ${t.name} ===================`);
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(t.url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    const getData = async () => {
      return page.evaluate(() => {
        const sidebar = document.querySelector("#sidebar-content");
        const main = document.querySelector("#content-area");
        const toc = document.querySelector("#content-side-layout") || document.querySelector("#table-of-contents-layout");
        const sR = sidebar?.getBoundingClientRect();
        const mR = main?.getBoundingClientRect();
        const tR = toc?.getBoundingClientRect();
        return {
          scrollY: window.scrollY,
          sidebar: sR ? { x: sR.x, y: sR.y, width: sR.width, height: sR.height, top: sR.top } : null,
          main: mR ? { x: mR.x, y: mR.y, width: mR.width, height: mR.height, center: mR.x + mR.width / 2 } : null,
          toc: tR ? { x: tR.x, y: tR.y, width: tR.width, height: tR.height, right: tR.right, top: tR.top } : null,
        };
      });
    };

    const initial = await getData();
    console.log("INITIAL (1920x1080, scrollY=0):", JSON.stringify(initial, null, 2));

    // Scroll to 800px
    await page.evaluate(() => window.scrollTo(0, 800));
    await page.waitForTimeout(500);

    const scrolled = await getData();
    console.log("SCROLLED (scrollY=800):", JSON.stringify(scrolled, null, 2));

    const prefix = t.name.includes("Luma") ? "naclac" : "swiv";
    await page.screenshot({ path: `scratch/screenshots/${prefix}-fixed-scrolled.png` });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `scratch/screenshots/${prefix}-fixed-top.png` });

    // Test different widths
    console.log("\nTesting responsive widths:");
    for (const width of [1920, 1536, 1440, 1280, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(300);
      const res = await getData();
      console.log(`WIDTH ${width}:`, JSON.stringify({
        sidebar_x: res.sidebar?.x,
        sidebar_w: res.sidebar?.width,
        main_x: res.main?.x,
        main_w: res.main?.width,
        main_center: res.main?.center,
        toc_x: res.toc?.x,
        toc_w: res.toc?.width,
        toc_right: res.toc?.right,
      }));
    }

    await page.close();
  }

  await browser.close();
  console.log("\nDone verification!");
}

run().catch(console.error);
