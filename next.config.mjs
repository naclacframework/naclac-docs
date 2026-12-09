import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.DOCS_EXPORT === "true" ? "export" : undefined,
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: process.env.NACLAC_DOCS_TURBOPACK_ROOT,
    rules: {
      "**/@mintlify/components/dist/utils/dedent.js": {
        loaders: [fileURLToPath(new URL("./mdx/keep-indent-loader.cjs", import.meta.url))],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;
