const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true
  });
  const page = await browser.newPage();
  await page.goto("https://docs.swiv.xyz/", { waitUntil: "networkidle" });
  const result = await page.evaluate(() => {
    const footer = document.querySelector("footer, #footer, [data-component-name='footer']");
    const socials = Array.from(document.querySelectorAll("a[href*='x.com'], a[href*='twitter.com'], a[href*='discord'], a[href*='github']"));
    return {
      footerFound: !!footer,
      footerOuter: footer ? footer.outerHTML : null,
      socialsCount: socials.length,
      socials: socials.map(s => ({ href: s.href, parent: s.parentElement?.className, html: s.outerHTML.slice(0, 300) }))
    };
  });
  console.log("FOOTER_HTML_START\n" + result.footerOuter + "\nFOOTER_HTML_END");
  await browser.close();
})().catch(console.error);
