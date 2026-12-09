import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const contentDir = process.env.CONTENT_DIR;
if (contentDir && fs.existsSync(contentDir)) {
  const publicDir = path.resolve("./public");
  fs.mkdirSync(publicDir, { recursive: true });
  try {
    const entries = fs.readdirSync(contentDir, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = path.join(contentDir, entry.name);
      const destPath = path.join(publicDir, entry.name);
      if (entry.isDirectory()) {
        if (["logo", "images", "assets", "public", "static", "img"].includes(entry.name.toLowerCase())) {
          fs.cpSync(srcPath, destPath, { recursive: true, force: true });
        }
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if ([".png", ".jpg", ".jpeg", ".svg", ".ico", ".webp", ".gif", ".css"].includes(ext)) {
          fs.copyFileSync(srcPath, destPath);
        }
      }
    }
  } catch {
    // Best-effort asset sync
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.DOCS_EXPORT === "true" ? "export" : undefined,
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "**/@mintlify/components/dist/utils/dedent.js": {
        loaders: [fileURLToPath(new URL("./mdx/keep-indent-loader.cjs", import.meta.url))],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;
