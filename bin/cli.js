#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { checkSettings, generatedPages, loadDocsJson } from "../content/docs-json.mjs";
import { googleFontsUrl, localFontPaths, resolveFonts } from "../content/fonts.mjs";
import { SpecUrlNotFetched, specCacheName } from "../content/openapi.mjs";
import { normalizeNavigation } from "../content/navigation.mjs";
import { MarkdownExportError, pageToMarkdown } from "../lib/page-markdown.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, "..");

const pkg = JSON.parse(
  fs.readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf-8")
);

function printHelp() {
  console.log(`
\x1b[1m\x1b[38;2;239;112;37mnaclac-docs\x1b[0m v${pkg.version}
Mintlify-compatible documentation engine & CLI

\x1b[1mUSAGE\x1b[0m
  $ naclac-docs <command> [directory] [options]

\x1b[1mCOMMANDS\x1b[0m
  \x1b[32mdev\x1b[0m   [dir]   Start the local documentation development server (default)
  \x1b[32mbuild\x1b[0m [dir]   Build static HTML export for production hosting
  \x1b[32mstart\x1b[0m         Serve the static export produced by "build" (default: ./out)
  \x1b[32minit\x1b[0m  [dir]   Initialize a new docs project with starter templates

\x1b[1mOPTIONS\x1b[0m
  -p, --port <port>   Port to listen on (default: 3000)
  -H, --host <host>   Host to bind server to (default: localhost)
  --no-open           Do not automatically open browser on dev or start
  --out <dir>         Static export directory: written by build, served by start (default: ./out)
  -v, --version       Display version
  -h, --help          Display this help message

\x1b[1mEXAMPLES\x1b[0m
  $ naclac-docs dev
  $ naclac-docs dev ./docs --port 3001
  $ naclac-docs build ./docs --out ./public/docs
  $ naclac-docs start --out ./public/docs
  $ naclac-docs init my-new-docs
`);
}

const COMMANDS = ["dev", "build", "start", "init"];

function parseCliArgs(argv) {
  const args = {
    command: "dev",
    targetDir: ".",
    targetDirGiven: false,
    port: 3000,
    host: "localhost",
    open: true,
    out: "./out",
  };

  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    }
    if (arg === "-v" || arg === "--version") {
      console.log(`naclac-docs v${pkg.version}`);
      process.exit(0);
    }
    if (arg === "-p" || arg === "--port") {
      args.port = parseInt(argv[++i], 10) || 3000;
    } else if (arg === "-H" || arg === "--host") {
      args.host = argv[++i] || "localhost";
    } else if (arg === "--no-open") {
      args.open = false;
    } else if (arg === "--out") {
      args.out = argv[++i] || "./out";
    } else if (!arg.startsWith("-")) {
      positional.push(arg);
    }
  }

  if (positional.length > 0) {
    const first = positional[0].toLowerCase();
    if (COMMANDS.includes(first)) {
      args.command = first;
      if (positional.length > 1) {
        args.targetDir = positional[1];
        args.targetDirGiven = true;
      }
    } else if (
      fs.existsSync(path.resolve(process.cwd(), positional[0])) &&
      fs.statSync(path.resolve(process.cwd(), positional[0])).isDirectory()
    ) {
      args.targetDir = positional[0];
      args.targetDirGiven = true;
    } else {
      console.error(
        `\x1b[31m[naclac-docs] Error:\x1b[0m "${positional[0]}" is neither a command (${COMMANDS.join(", ")}) nor an existing directory. Run "naclac-docs --help".`
      );
      process.exit(1);
    }
  }

  return args;
}

function openBrowser(url) {
  const platform = process.platform;
  if (platform === "darwin") {
    spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
  } else if (platform === "win32") {
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  }
}

function copyDirectory(src, dest, ignore = new Set()) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (ignore.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath, ignore);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function fail(message) {
  console.error(`\n\x1b[31m[naclac-docs] Error:\x1b[0m ${message}\n`);
  process.exit(1);
}

function findEngineNodeModules() {
  let dir = PACKAGE_ROOT;
  for (;;) {
    const candidate = path.join(dir, "node_modules");
    if (fs.existsSync(path.join(candidate, "next", "dist", "bin", "next"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return fail(
    "Next.js was not found in node_modules next to or above the engine. Install @naclac/docs with your package manager (in a local checkout: pnpm install --ignore-workspace)."
  );
}

function syncDocsAssets(contentDir, engineDir) {
  const publicDir = path.join(engineDir, "public");
  fs.mkdirSync(publicDir, { recursive: true });

  const entries = fs.readdirSync(contentDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(contentDir, entry.name);
    const destPath = path.join(publicDir, entry.name);

    if (entry.isDirectory()) {
      if (["logo", "images", "assets", "public", "static", "img"].includes(entry.name.toLowerCase())) {
        copyDirectory(srcPath, destPath);
      }
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if ([".png", ".jpg", ".jpeg", ".svg", ".ico", ".webp", ".gif", ".css"].includes(ext)) {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }
}

function syncEngineFiles(srcRoot, destDir) {
  fs.mkdirSync(destDir, { recursive: true });

  const ignoreList = new Set([".git", ".next", "node_modules", "out"]);
  const itemsToCopy = [
    "app",
    "components",
    "content",
    "mdx",
    "public",
    "package.json",
    "next.config.mjs",
    "postcss.config.mjs",
    "tsconfig.json",
    "next-env.d.ts",
  ];

  for (const item of itemsToCopy) {
    const src = path.join(srcRoot, item);
    const dest = path.join(destDir, item);
    if (fs.existsSync(src)) {
      if (fs.statSync(src).isDirectory()) {
        copyDirectory(src, dest, ignoreList);
      } else {
        fs.copyFileSync(src, dest);
      }
    }
  }
}

function getProjectWorkspaceDir(contentDir) {
  const hash = crypto.createHash("md5").update(path.resolve(contentDir)).digest("hex").slice(0, 8);
  const baseName = path.basename(contentDir).replace(/[^a-zA-Z0-9_-]/g, "") || "docs";
  return path.join(os.homedir(), ".naclac-docs", `v${pkg.version}`, "workspaces", `${baseName}-${hash}`);
}

function linkNodeModules(workspaceDir, engineNodeModules) {
  const link = path.join(workspaceDir, "node_modules");
  let existing = null;
  try {
    existing = fs.lstatSync(link);
  } catch (err) {
    if (err.code !== "ENOENT") fail(`Cannot inspect ${link} (${err.code}).`);
  }

  if (existing) {
    if (!existing.isSymbolicLink()) {
      fail(`${link} exists and is not a link to the engine's node_modules. Delete the ${workspaceDir} folder and run again.`);
    }
    if (fs.realpathSync(link) === fs.realpathSync(engineNodeModules)) return;
    fs.rmSync(link, { force: true });
  }

  try {
    fs.symlinkSync(engineNodeModules, link, process.platform === "win32" ? "junction" : "dir");
  } catch (err) {
    fail(`Cannot link ${link} to ${engineNodeModules} (${err.code}).`);
  }
}

function commonAncestor(a, b) {
  if (path.parse(a).root.toLowerCase() !== path.parse(b).root.toLowerCase()) {
    fail(`${a} and ${b} are on different drives. Run naclac-docs from a project on the same drive as your home folder.`);
  }
  const partsA = a.split(path.sep);
  const partsB = b.split(path.sep);
  const shared = [];
  for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
    if (partsA[i].toLowerCase() !== partsB[i].toLowerCase()) break;
    shared.push(partsA[i]);
  }
  return shared.length <= 1 ? path.parse(a).root : shared.join(path.sep);
}

const MARKDOWN_MANIFEST = ".naclac-markdown.json";

function generateMarkdownPages(contentDir, workspaceDir) {
  const ids = new Set(["index"]);
  let docsConfig;
  let navigation;
  try {
    docsConfig = loadDocsJson(contentDir);
    navigation = normalizeNavigation(docsConfig.navigation, docsConfig.name);
  } catch (error) {
    fail(error.message);
  }
  const settings = checkSettings(docsConfig);
  for (const warning of settings.warnings) console.warn(`Warning: ${warning}`);
  if (settings.errors.length > 0) fail(settings.errors.join("\n"));
  for (const variant of navigation.variants) {
    for (const tab of variant.tabs) for (const group of tab.groups) for (const id of group.pages) ids.add(id);
  }

  const generated = generatedPages(docsConfig);
  const pages = new Set();
  for (const id of ids) {
    if (generated.has(id) || fs.existsSync(path.join(contentDir, `${id}.mdx`))) pages.add(id);
    else if (id !== "index") fail(`docs.json lists "${id}" but ${id}.mdx does not exist.`);
  }

  const publicDir = path.join(workspaceDir, "public");
  const manifestPath = path.join(publicDir, MARKDOWN_MANIFEST);
  if (fs.existsSync(manifestPath)) {
    for (const previous of JSON.parse(fs.readFileSync(manifestPath, "utf-8"))) {
      fs.rmSync(path.join(publicDir, previous), { force: true });
    }
  }

  const written = [];
  for (const id of pages) {
    let markdown;
    try {
      const source = generated.get(id)?.source ?? fs.readFileSync(path.join(contentDir, `${id}.mdx`), "utf-8");
      markdown = pageToMarkdown(source, `${id}.mdx`, pages, contentDir, docsConfig.variables);
    } catch (error) {
      if (error instanceof MarkdownExportError) fail(error.message);
      throw error;
    }
    const target = path.join(publicDir, `${id}.md`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, markdown);
    written.push(`${id}.md`);
  }
  fs.writeFileSync(manifestPath, JSON.stringify(written));
}

async function fetchSpecUrls(contentDir, workspaceDir) {
  const cacheDir = path.join(workspaceDir, ".naclac-specs");
  fs.rmSync(cacheDir, { recursive: true, force: true });
  fs.mkdirSync(cacheDir, { recursive: true });
  process.env.NACLAC_SPEC_CACHE = cacheDir;

  for (let round = 0; round < 100; round += 1) {
    try {
      loadDocsJson(contentDir);
      return;
    } catch (error) {
      if (!(error instanceof SpecUrlNotFetched)) return;
      const url = new URL(error.url);
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
        fail(`The specification URL ${error.url} must use https (http is allowed only for localhost).`);
      }
      let response;
      try {
        response = await fetch(error.url, { signal: AbortSignal.timeout(30000) });
      } catch (fetchError) {
        const cause = fetchError.cause?.code ?? fetchError.cause?.message;
        fail(`Could not download the specification ${error.url}: ${fetchError.message}${cause ? ` (${cause})` : ""}.`);
      }
      if (!response.ok) {
        await response.body?.cancel();
        fail(`Could not download the specification ${error.url}: the server answered ${response.status}.`);
      }
      fs.writeFileSync(path.join(cacheDir, specCacheName(error.url)), await response.text());
    }
  }
  fail("docs.json references more than 100 specification URLs.");
}

async function prepareFonts(contentDir, engineDir) {
  let fonts;
  try {
    fonts = resolveFonts(loadDocsJson(contentDir).fonts).fonts;
  } catch (error) {
    fail(error.message);
  }
  if (!fonts) return;

  for (const source of localFontPaths(fonts)) {
    const from = path.resolve(contentDir, `.${source}`);
    const relative = path.relative(contentDir, from);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      fail(`docs.json font source "${source}" points outside the project.`);
    }
    if (!fs.existsSync(from)) fail(`docs.json font source "${source}" does not exist; expected the file at ${from}.`);
    const to = path.join(engineDir, "public", relative);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }

  const url = googleFontsUrl(fonts);
  if (!url) return;
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    fail(`Could not reach Google Fonts to check the fonts in docs.json (${url}): ${error.message}`);
  }
  await response.body?.cancel();
  if (!response.ok) {
    fail(
      `Google Fonts answered ${response.status} for ${url}. Check the spelling of the font family in docs.json, and that the family offers the weights in that URL; to use a font without them, set "source" to a font file.`
    );
  }
}

async function ensureProjectWorkspace(contentDir) {
  const engineNodeModules = findEngineNodeModules();
  const workspaceDir = getProjectWorkspaceDir(contentDir);
  fs.mkdirSync(workspaceDir, { recursive: true });

  linkNodeModules(workspaceDir, engineNodeModules);

  syncEngineFiles(PACKAGE_ROOT, workspaceDir);
  syncDocsAssets(contentDir, workspaceDir);
  await fetchSpecUrls(contentDir, workspaceDir);
  generateMarkdownPages(contentDir, workspaceDir);
  await prepareFonts(contentDir, workspaceDir);

  const turbopackRoot = commonAncestor(fs.realpathSync(workspaceDir), fs.realpathSync(engineNodeModules));
  return { engineDir: workspaceDir, turbopackRoot };
}

function resolveContentDir(targetDir) {
  const resolved = path.resolve(process.cwd(), targetDir);
  const docsPath = path.join(resolved, "docs.json");
  const mintPath = path.join(resolved, "mint.json");

  if (!fs.existsSync(docsPath) && !fs.existsSync(mintPath)) {
    console.error(`
\x1b[31m[naclac-docs] Error:\x1b[0m Could not find "docs.json" or "mint.json" in:
  ${resolved}

To create a starter documentation template, run:
  \x1b[36mnaclac-docs init\x1b[0m
`);
    process.exit(1);
  }

  return resolved;
}

function runInit(targetDir) {
  const resolved = path.resolve(process.cwd(), targetDir);
  if (!fs.existsSync(resolved)) {
    fs.mkdirSync(resolved, { recursive: true });
  }

  const docsJsonPath = path.join(resolved, "docs.json");
  if (fs.existsSync(docsJsonPath)) {
    console.error(`\x1b[31mError:\x1b[0m "docs.json" already exists in ${resolved}`);
    process.exit(1);
  }

  const starterDocsJson = {
    name: "My Documentation",
    navigation: {
      tabs: [
        {
          tab: "Documentation",
          groups: [
            {
              group: "Get Started",
              pages: ["introduction", "quickstart"],
            },
          ],
        },
      ],
    },
  };

  const starterIntroMdx = `---
title: "Introduction"
description: "Welcome to your documentation portal."
---

## Overview

Welcome to your documentation! This site is powered by the Naclac Docs engine.

<CardGroup cols={2}>
  <Card title="Quick Start" icon="rocket" href="/quickstart">
    Follow the step-by-step guide to get up and running.
  </Card>
  <Card title="Architecture" icon="cubes" href="/introduction">
    Learn how the project is structured.
  </Card>
</CardGroup>
`;

  const starterQuickstartMdx = `---
title: "Quick Start"
description: "Get started in less than 5 minutes."
---

## Getting Started

Follow these simple steps:

<Steps>
  <Step title="Install CLI">
    Install your package globally:

    \`\`\`bash
    npm install -g my-project
    \`\`\`
  </Step>
  <Step title="Configure your workspace">
    Initialize your project:

    \`\`\`bash
    my-project init
    \`\`\`
  </Step>
</Steps>

<Tip>
  Edit your .mdx files to see live updates in the browser!
</Tip>
`;

  fs.writeFileSync(docsJsonPath, JSON.stringify(starterDocsJson, null, 2), "utf-8");
  fs.writeFileSync(path.join(resolved, "introduction.mdx"), starterIntroMdx, "utf-8");
  fs.writeFileSync(path.join(resolved, "quickstart.mdx"), starterQuickstartMdx, "utf-8");

  console.log(`
\x1b[32m✓ Created starter documentation in:\x1b[0m
  ${resolved}

\x1b[1mFiles created:\x1b[0m
  • docs.json
  • introduction.mdx
  • quickstart.mdx

\x1b[1mTo start preview:\x1b[0m
  $ naclac-docs dev ${targetDir !== "." ? targetDir : ""}
`);
}

async function runDev(args) {
  const contentDir = resolveContentDir(args.targetDir);
  const { engineDir, turbopackRoot } = await ensureProjectWorkspace(contentDir);
  const nextBin = path.join(engineDir, "node_modules", "next", "dist", "bin", "next");

  console.log(`\x1b[1m\x1b[38;2;239;112;37m[naclac-docs]\x1b[0m Loading documentation from: \x1b[36m${contentDir}\x1b[0m`);
  console.log(`\x1b[1m\x1b[38;2;239;112;37m[naclac-docs]\x1b[0m Starting dev server at: \x1b[32mhttp://${args.host}:${args.port}\x1b[0m\n`);

  const env = {
    ...process.env,
    CONTENT_DIR: contentDir,
    NACLAC_DOCS_TURBOPACK_ROOT: turbopackRoot,
    PORT: String(args.port),
  };

  const child = spawn(process.execPath, [nextBin, "dev", "-p", String(args.port), "-H", args.host], {
    cwd: engineDir,
    stdio: "inherit",
    env,
  });

  if (args.open) {
    setTimeout(() => {
      openBrowser(`http://${args.host}:${args.port}`);
    }, 2000);
  }

  child.on("close", (code) => {
    process.exit(code ?? 0);
  });
}

async function runBuild(args) {
  const contentDir = resolveContentDir(args.targetDir);
  const { engineDir, turbopackRoot } = await ensureProjectWorkspace(contentDir);
  const nextBin = path.join(engineDir, "node_modules", "next", "dist", "bin", "next");
  const outputDir = path.resolve(process.cwd(), args.out);

  console.log(`\x1b[1m\x1b[38;2;239;112;37m[naclac-docs]\x1b[0m Building static documentation from: \x1b[36m${contentDir}\x1b[0m`);

  const env = {
    ...process.env,
    CONTENT_DIR: contentDir,
    NACLAC_DOCS_TURBOPACK_ROOT: turbopackRoot,
    DOCS_EXPORT: "true",
  };

  const child = spawn(process.execPath, [nextBin, "build"], {
    cwd: engineDir,
    stdio: "inherit",
    env,
  });

  child.on("close", (code) => {
    if (code !== 0) {
      console.error(`\x1b[31m[naclac-docs] Build failed with code ${code}\x1b[0m`);
      process.exit(code ?? 1);
    }

    const exportOut = path.join(engineDir, "out");
    if (fs.existsSync(exportOut)) {
      copyDirectory(exportOut, outputDir);
      console.log(`\n\x1b[32m✓ Static documentation export complete!\x1b[0m`);
      console.log(`📁 Export directory: \x1b[36m${outputDir}\x1b[0m\n`);
    } else {
      console.log(`\n\x1b[32m✓ Documentation build complete!\x1b[0m\n`);
    }
    process.exit(0);
  });
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function isFile(filePath) {
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
}

/**
 * Maps a request pathname to a file inside the static export root, or null
 * when nothing matches. Tries the exact file, then `<path>.html`, then
 * `<path>/index.html`. A result outside `root` is never returned.
 */
function resolveExportFile(root, pathname) {
  const relative = pathname.replace(/^\/+/, "");
  const base = path.resolve(root, relative);
  if (base !== root && !base.startsWith(root + path.sep)) return null;
  const isRoot = relative === "";
  const candidates = [
    isRoot ? null : base,
    isRoot ? null : `${base}.html`,
    path.join(base, "index.html"),
  ];
  for (const candidate of candidates) {
    if (candidate && isFile(candidate)) return candidate;
  }
  return null;
}

function runStart(args) {
  if (args.targetDirGiven) {
    console.error(
      `\x1b[31m[naclac-docs] Error:\x1b[0m "start" serves the export directory given by --out (default ./out), not a docs directory. Use: naclac-docs start --out <dir>`
    );
    process.exit(1);
  }

  const root = path.resolve(process.cwd(), args.out);
  if (!isFile(path.join(root, "404.html"))) {
    console.error(
      `\x1b[31m[naclac-docs] Error:\x1b[0m No static export found in ${root}. Run "naclac-docs build <dir>" first, or pass the export directory with --out.`
    );
    process.exit(1);
  }

  const notFoundPage = path.join(root, "404.html");

  const server = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end();
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    } catch {
      res.writeHead(400);
      res.end("Bad request");
      return;
    }

    const file = resolveExportFile(root, pathname);
    const status = file ? 200 : 404;
    const target = file ?? (isFile(notFoundPage) ? notFoundPage : null);
    if (!target) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const type = MIME_TYPES[path.extname(target).toLowerCase()] ?? "application/octet-stream";
    res.writeHead(status, { "Content-Type": type });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(target).pipe(res);
  });

  server.on("error", (err) => {
    console.error(
      `\x1b[31m[naclac-docs] Error:\x1b[0m Could not listen on ${args.host}:${args.port} (${err.code ?? err.message}). Choose another port with --port.`
    );
    process.exit(1);
  });

  server.listen(args.port, args.host, () => {
    const url = `http://${args.host}:${args.port}`;
    console.log(`\x1b[1m\x1b[38;2;239;112;37m[naclac-docs]\x1b[0m Serving static export from: \x1b[36m${root}\x1b[0m`);
    console.log(`\x1b[1m\x1b[38;2;239;112;37m[naclac-docs]\x1b[0m Production server at: \x1b[32m${url}\x1b[0m\n`);
    if (args.open) openBrowser(url);
  });
}

const args = parseCliArgs(process.argv.slice(2));

switch (args.command) {
  case "init":
    runInit(args.targetDir);
    break;
  case "build":
    await runBuild(args);
    break;
  case "start":
    runStart(args);
    break;
  case "dev":
  default:
    await runDev(args);
    break;
}
