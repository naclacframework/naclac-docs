import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function probe() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  for (const t of ["live", "local"]) {
    const url = t === "live" ? "https://docs.swiv.xyz/mechanics" : "http://localhost:3888/mechanics";
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(2000);
    await p.evaluate(() => {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    });

    const info = await p.evaluate(() => {
      const allDivs = Array.from(document.querySelectorAll("main div"));
      const callout = allDivs.find(d => d.textContent.includes("The closer your prediction") && d.querySelector("svg, i"));
      if (!callout) return null;
      const s = window.getComputedStyle(callout);
      return {
        className: callout.className,
        bg: s.backgroundColor,
        border: s.border,
        color: s.color,
      };
    });

    console.log(t, info);
    await ctx.close();
  }

  await browser.close();
}

probe().catch(console.error);
