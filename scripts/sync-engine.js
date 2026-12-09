import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf-8"));
const cacheDir = path.join(os.homedir(), ".naclac-docs", `v${pkg.version}`);
const workspacesDir = path.join(cacheDir, "workspaces");

function copyDir(src, dest, ignore = new Set()) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (ignore.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, ignore);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

const items = [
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

const targets = [cacheDir];
if (fs.existsSync(workspacesDir)) {
  for (const ws of fs.readdirSync(workspacesDir)) {
    targets.push(path.join(workspacesDir, ws));
  }
}

const ignore = new Set([".git", ".next", "node_modules", "out", "scratch"]);

for (const target of targets) {
  for (const item of items) {
    const src = path.resolve(item);
    const dest = path.join(target, item);
    if (fs.existsSync(src)) {
      if (fs.statSync(src).isDirectory()) {
        copyDir(src, dest, ignore);
      } else {
        fs.copyFileSync(src, dest);
      }
    }
  }
  console.log(`Synced to: ${target}`);
}
