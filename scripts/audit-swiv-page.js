import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

const pagePath = process.argv[2] || "/";
const pageClean = pagePath === "/" ? "index" : pagePath.replace(/^\//, "").replace(/\//g, "-");
const outDir = path.resolve(`scratch/swiv-audit/${pageClean}`);
fs.mkdirSync(outDir, { recursive: true });

async function audit() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const targets = [
    { name: "live", baseUrl: "https://docs.swiv.xyz" },
    { name: "local", baseUrl: "http://localhost:3888" },
  ];

  const results = {};

  for (const target of targets) {
    const url = `${target.baseUrl}${pagePath}`;
    console.log(`\nAuditing ${target.name}: ${url}`);

    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Desktop Dark (1920x1080)
    await page.setViewportSize({ width: 1920, height: 1080 });
    let navigated = false;
    for (let attempt = 1; attempt <= 3 && !navigated; attempt++) {
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
        navigated = true;
      } catch (err) {
        if (attempt === 3) throw err;
        console.warn(`Attempt ${attempt} failed for ${url}, retrying in 2s...`);
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    await page.waitForTimeout(2000);

    // Ensure dark mode
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
      try { localStorage.setItem("theme", "dark"); } catch {}
    });
    await page.waitForTimeout(500);

    await page.screenshot({ path: path.join(outDir, `${target.name}-desktop-dark-top.png`) });

    // Scroll to bottom
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${target.name}-desktop-dark-bottom.png`) });

    // 2. Desktop Light
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      try { localStorage.setItem("theme", "light"); } catch {}
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${target.name}-desktop-light-top.png`) });

    // 3. Tablet Dark (820x1180)
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${target.name}-tablet-dark-top.png`) });

    // 4. Mobile Dark (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${target.name}-mobile-dark-top.png`) });

    // Open mobile sidebar drawer
    const navBarToggle = await page.$("button#mobile-sidebar-toggle, button.flex.items-center.h-14.py-4.px-5");
    if (navBarToggle) {
      await navBarToggle.click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(outDir, `${target.name}-mobile-sidebar-drawer.png`) });
      // Close drawer (click backdrop or press Escape)
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
    }

    // Extract metrics from Desktop
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(500);

    const metrics = await page.evaluate(() => {
      const getStyles = (el, props) => {
        if (!el) return null;
        const s = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const res = { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } };
        for (const p of props) res[p] = s.getPropertyValue(p);
        return res;
      };

      const h1 = document.querySelector("h1");
      const h2 = document.querySelector("h2");
      const p = document.querySelector("main p");
      const navbar = document.querySelector("header, [id*='header'], [class*='navbar']");
      const sidebar = document.querySelector("#sidebar-content, nav[aria-label='Pages']");
      const main = document.querySelector("#content-area, main");
      const toc = document.querySelector("#content-side-layout, #table-of-contents-layout");
      const footer = document.querySelector("footer, #footer, [class*='footer']");

      return {
        h1: getStyles(h1, ["font-size", "line-height", "font-weight", "color", "margin-top", "margin-bottom"]),
        h2: getStyles(h2, ["font-size", "line-height", "font-weight", "color", "margin-top", "margin-bottom"]),
        p: getStyles(p, ["font-size", "line-height", "color"]),
        navbar: getStyles(navbar, ["height", "background-color", "border-bottom-width", "border-bottom-color"]),
        sidebar: getStyles(sidebar, ["width", "background-color", "border-right-width", "border-right-color", "top", "position"]),
        main: getStyles(main, ["max-width", "margin-left", "margin-right", "padding-left", "padding-right"]),
        toc: getStyles(toc, ["width", "top", "position", "border-left-width", "border-left-color"]),
        footer: getStyles(footer, ["margin-top", "padding-top", "border-top-width"]),
        tocItems: Array.from(document.querySelectorAll("#table-of-contents-content a, nav[aria-label='On this page'] a")).map(a => a.textContent?.trim()),
        sidebarGroups: Array.from(document.querySelectorAll(".sidebar-title, [class*='sidebar-title'], [class*='group-header']")).map(g => g.textContent?.trim()),
      };
    });

    results[target.name] = metrics;
    await context.close();
  }

  await browser.close();

  fs.writeFileSync(path.join(outDir, "metrics.json"), JSON.stringify(results, null, 2));
  console.log(`\nAudit completed for ${pagePath}! Screenshots and metrics saved to: ${outDir}`);
}

audit().catch(console.error);
