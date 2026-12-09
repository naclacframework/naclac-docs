import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/hp/Documents/naclac-fw/website/node_modules/.pnpm/playwright@1.63.0/node_modules/playwright");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};

function createStaticServer(rootDir) {
  return http.createServer((req, res) => {
    let reqPath = decodeURIComponent(req.url.split("?")[0].split("#")[0]);
    if (reqPath === "/") reqPath = "/index";

    let filePath = path.join(rootDir, reqPath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!fs.existsSync(filePath)) {
      if (fs.existsSync(filePath + ".html")) {
        filePath = filePath + ".html";
      } else if (fs.existsSync(path.join(filePath, "index.html"))) {
        filePath = path.join(filePath, "index.html");
      }
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";
      res.writeHead(200, { "Content-Type": contentType });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
    }
  });
}

const OUT_DIR = "C:\\Users\\hp\\.gemini\\antigravity-ide\\brain\\e82e7d9f-f270-4482-bfd6-b85d736211ae\\scratch\\screenshots";
fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch({
    executablePath: "C:\\Users\\hp\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe",
    headless: true,
  });

  const darkContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
  });
  const lightContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });

  // 1. Swiv Local
  const swivDir = "C:\\Users\\hp\\Documents\\naclac-fw\\website\\scratch\\test-swiv";
  const swivServer = createStaticServer(swivDir);
  await new Promise((resolve) => swivServer.listen(4173, resolve));
  console.log("Serving Swiv on http://localhost:4173");

  const swivDark = await darkContext.newPage();
  await swivDark.goto("http://localhost:4173/", { waitUntil: "networkidle" });
  await swivDark.screenshot({ path: path.join(OUT_DIR, "swiv-local-dark.png"), fullPage: false });

  const swivLight = await lightContext.newPage();
  await swivLight.goto("http://localhost:4173/", { waitUntil: "networkidle" });
  await swivLight.screenshot({ path: path.join(OUT_DIR, "swiv-local-light.png"), fullPage: false });
  await swivDark.close();
  await swivLight.close();
  swivServer.close();

  // 2. Naclac Local
  const naclacDir = "C:\\Users\\hp\\Documents\\naclac-fw\\website\\scratch\\test-naclac";
  const naclacServer = createStaticServer(naclacDir);
  await new Promise((resolve) => naclacServer.listen(4174, resolve));
  console.log("Serving Naclac on http://localhost:4174");

  const naclacDark = await darkContext.newPage();
  await naclacDark.goto("http://localhost:4174/", { waitUntil: "networkidle" });
  await naclacDark.screenshot({ path: path.join(OUT_DIR, "naclac-local-dark.png"), fullPage: false });

  const naclacLight = await lightContext.newPage();
  await naclacLight.goto("http://localhost:4174/", { waitUntil: "networkidle" });
  await naclacLight.screenshot({ path: path.join(OUT_DIR, "naclac-local-light.png"), fullPage: false });
  await naclacDark.close();
  await naclacLight.close();
  naclacServer.close();

  await browser.close();
  console.log("All local screenshots captured successfully to", OUT_DIR);
}

run().catch((err) => {
  console.error("Local capture error:", err);
  process.exit(1);
});
