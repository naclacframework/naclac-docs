import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { evaluate } from "file:///C:/Users/hp/.naclac-docs/v0.1.7/node_modules/next-mdx-remote-client/dist/rsc/evaluate.js";

async function run() {
  const remarkGfm = (await import(pathToFileURL("C:/Users/hp/.naclac-docs/v0.1.7/node_modules/remark-gfm/index.js"))).default;
  const remarkMath = (await import(pathToFileURL("C:/Users/hp/.naclac-docs/v0.1.7/node_modules/remark-math/index.js"))).default;
  const rehypeSlug = (await import(pathToFileURL("C:/Users/hp/.naclac-docs/v0.1.7/node_modules/rehype-slug/index.js"))).default;
  const rehypeKatex = (await import(pathToFileURL("C:/Users/hp/.naclac-docs/v0.1.7/node_modules/rehype-katex/index.js"))).default;

  const source = fs.readFileSync("c:/Users/hp/Documents/naclac-fw/website/swiv-docs/mechanics.mdx", "utf-8");

  const res = await evaluate({
    source,
    options: {
      parseFrontmatter: true,
      mdxOptions: {
        remarkPlugins: [remarkGfm, remarkMath],
        rehypePlugins: [rehypeSlug, rehypeKatex],
      }
    }
  });

  console.log("Compile result:\nError:", res.error, "\nContent type:", typeof res.content, "\nProps:", res.content?.props);
}

run().catch(console.error);
