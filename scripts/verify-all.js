import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

async function verify() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const screenshotDir = "C:/Users/hp/.gemini/antigravity-ide/brain/e82e7d9f-f270-4482-bfd6-b85d736211ae/scratch/screenshots";

  console.log("=== 1. DESKTOP SCROLL VERIFICATION (SWIV & NACLAC) ===");
  for (const [name, url] of [["Swiv", "http://localhost:3888/"], ["Naclac", "http://localhost:3800/"]]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    const initialPos = await page.evaluate(() => {
      const sidebar = document.querySelector("#sidebar-content");
      const toc = document.querySelector("#table-of-contents-content")?.closest("nav") || document.querySelector("nav[aria-label='On this page']");
      return {
        sidebarTop: sidebar ? sidebar.getBoundingClientRect().top : null,
        tocTop: toc ? toc.getBoundingClientRect().top : null,
      };
    });

    // Scroll window down 500px
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);

    const afterScrollPos = await page.evaluate(() => {
      const sidebar = document.querySelector("#sidebar-content");
      const toc = document.querySelector("#table-of-contents-content")?.closest("nav") || document.querySelector("nav[aria-label='On this page']");
      return {
        sidebarTop: sidebar ? sidebar.getBoundingClientRect().top : null,
        tocTop: toc ? toc.getBoundingClientRect().top : null,
      };
    });

    console.log(`[${name}] Initial top:`, initialPos);
    console.log(`[${name}] After scroll 500px top:`, afterScrollPos);
    const sidebarMoved = initialPos.sidebarTop !== afterScrollPos.sidebarTop;
    const tocMoved = initialPos.tocTop !== afterScrollPos.tocTop;
    console.log(`[${name}] Sidebar remained fixed: ${!sidebarMoved} (initial=${initialPos.sidebarTop}, after=${afterScrollPos.sidebarTop})`);
    console.log(`[${name}] TOC remained fixed: ${!tocMoved} (initial=${initialPos.tocTop}, after=${afterScrollPos.tocTop})`);

    await page.close();
  }

  console.log("\n=== 2. FAQ ACCORDION HOVER COLOR (SWIV) ===");
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto("http://localhost:3888/faq", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    // Hover on first summary
    const summary = await page.$("summary, [data-component-name='accordion'] summary");
    if (summary) {
      await summary.hover();
      await page.waitForTimeout(300);
      const hoverStyle = await page.evaluate(() => {
        const s = document.querySelector("summary, [data-component-name='accordion'] summary");
        return {
          backgroundColor: s ? window.getComputedStyle(s).backgroundColor : null,
          color: s ? window.getComputedStyle(s).color : null,
        };
      });
      console.log("FAQ Accordion Summary (Light) Hover Style:", hoverStyle);

      // Now toggle dark mode
      await page.evaluate(() => {
        document.documentElement.classList.add("dark");
        document.documentElement.classList.remove("light");
      });
      await page.waitForTimeout(300);
      const darkHoverStyle = await page.evaluate(() => {
        const s = document.querySelector("summary, [data-component-name='accordion'] summary");
        return {
          backgroundColor: s ? window.getComputedStyle(s).backgroundColor : null,
          color: s ? window.getComputedStyle(s).color : null,
        };
      });
      console.log("FAQ Accordion Summary (Dark) Hover Style:", darkHoverStyle);
    } else {
      console.log("No summary found on FAQ page!");
    }
    await page.close();
  }

  console.log("\n=== 3. MOBILE SIDEBAR DRAWER (SWIV & NACLAC) ===");
  for (const [name, url] of [["Swiv", "http://localhost:3888/faq"], ["Naclac", "http://localhost:3800/"]]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    // Click mobile sidebar toggle
    const toggle = await page.$("#mobile-sidebar-toggle");
    if (toggle) {
      await toggle.click();
      await page.waitForTimeout(500);

      const drawerInfo = await page.evaluate(() => {
        const drawer = document.querySelector(".animate-slide-in-left");
        const logoImg = drawer?.querySelector(".nav-logo");
        const anchors = Array.from(drawer?.querySelectorAll(".nav-anchor") || []).map(a => a.textContent?.trim());
        const groupHeaders = Array.from(drawer?.querySelectorAll(".sidebar-group-header") || []).map(h => ({
          text: h.textContent?.trim(),
          fontWeight: window.getComputedStyle(h).fontWeight,
          textTransform: window.getComputedStyle(h).textTransform,
        }));
        return {
          drawerBg: drawer ? window.getComputedStyle(drawer).backgroundColor : null,
          hasLogoImg: !!logoImg,
          logoSrc: logoImg ? logoImg.getAttribute("src") : null,
          anchors,
          groupHeaders,
        };
      });

      console.log(`[${name} Mobile Drawer]:`, JSON.stringify(drawerInfo, null, 2));

      await page.screenshot({ path: path.join(screenshotDir, `${name.toLowerCase()}-mobile-drawer.png`) });
      console.log(`Saved screenshot: ${name.toLowerCase()}-mobile-drawer.png`);
    } else {
      console.log(`[${name}] No #mobile-sidebar-toggle found!`);
    }
    await page.close();
  }

  await browser.close();
}

verify().catch(console.error);
