import fs from "node:fs";
import { cache, type ComponentProps, type ReactElement } from "react";
import { evaluate } from "next-mdx-remote-client/rsc";
import { serialize } from "next-mdx-remote-client/serialize";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkSmartypants from "remark-smartypants";
import rehypeSlug from "rehype-slug";
import rehypeKatex from "rehype-katex";
import { ClientMdx } from "@/mdx/client-mdx";
import rehypeCodeMeta from "@/mdx/rehype-code-meta";
import rehypeSearchSections, { type SearchSection } from "@/mdx/rehype-search-sections";
import {
  Accordion,
  AccordionGroup,
  Card,
  CardGroup,
  H2,
  H3,
  Info,
  MintTable,
  Note,
  StepItem,
  Steps,
  Tabs,
  TabItem,
  Tip,
  Warning,
  Check,
} from "@/mdx/mdx-components";
import { CodeGroup, Pre } from "@/mdx/code-blocks";
import { slugToFile, getSiteConfig } from "./nav";

function Table(props: ComponentProps<"table">) {
  if (getSiteConfig().theme === "mint") {
    return (
      <MintTable>
        <table {...props} />
      </MintTable>
    );
  }
  return (
    <div className="table-scroll-container my-6 w-full max-w-full overflow-x-auto [overscroll-behavior-x:contain] [overscroll-behavior-y:auto] touch-pan-x touch-pan-y">
      <table {...props} />
    </div>
  );
}

// Built here (a server file), not inside the "use client" module — a plain
// object grouping multiple client-component references, when exported
// directly from a "use client" file and read from server code, collapses
// to a single opaque client reference (every property lookup returns
// undefined). Individual named imports don't have that problem.
const mdxComponents: NonNullable<Parameters<typeof evaluate>[0]["components"]> = {
  Accordion,
  AccordionGroup,
  Card,
  CardGroup,
  CodeGroup,
  Columns: CardGroup,
  Steps,
  Step: StepItem,
  Tabs,
  Tab: TabItem,
  Note,
  Info,
  Tip,
  Warning,
  Check,
  pre: Pre,
  h2: H2,
  h3: H3,
  table: Table,
};

export type PageFrontmatter = {
  title?: string;
  sidebarTitle?: string;
  description?: string;
};

export type LoadedPage = {
  content: ReactElement;
  frontmatter: PageFrontmatter;
};

/**
 * True when the MDX source declares its own components with a top-level
 * `export` (outside fenced code). Those pages are rendered in the browser.
 */
export function definesInlineComponents(source: string): boolean {
  const outsideFences = source.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
  return /^export\s/m.test(outsideFences);
}

/**
 * Compiles one .mdx source with the site's MDX pipeline; `sourceName` names
 * the page in the error thrown when it does not compile. When `searchSink`
 * is given, the page's heading-delimited text sections are appended to it.
 */
export async function evaluatePage(
  source: string,
  sourceName: string,
  searchSink?: SearchSection[]
): Promise<LoadedPage> {
  const site = getSiteConfig();
  const iconLib = site.icons?.library ?? "fontawesome";
  const components = {
    ...mdxComponents,
    Card: (props: any) => <Card iconLibrary={iconLib} {...props} />,
  };
  const searchPlugins: Array<[typeof rehypeSearchSections, { sink: SearchSection[] }]> = searchSink
    ? [[rehypeSearchSections, { sink: searchSink }]]
    : [];
  const mdxOptions: NonNullable<NonNullable<Parameters<typeof evaluate>[0]["options"]>["mdxOptions"]> = {
    remarkPlugins: [
      remarkGfm,
      remarkMath,
      [remarkSmartypants, { dashes: false, ellipses: false, backticks: false }],
    ],
    rehypePlugins: [rehypeSlug, ...searchPlugins, rehypeKatex, rehypeCodeMeta],
  };

  if (definesInlineComponents(source)) {
    const result = await serialize({ source, options: { parseFrontmatter: true, mdxOptions } });
    if ("error" in result) {
      throw new Error(`Could not compile ${sourceName}: ${result.error.message}`);
    }
    return {
      content: (
        <ClientMdx
          compiledSource={result.compiledSource}
          frontmatter={result.frontmatter}
          iconLibrary={iconLib}
          theme={site.theme}
        />
      ),
      frontmatter: result.frontmatter as PageFrontmatter,
    };
  }

  const { content, frontmatter, error } = await evaluate({
    source,
    components,
    options: { parseFrontmatter: true, mdxOptions },
  });
  if (error) {
    throw new Error(`Could not compile ${sourceName}: ${error.message}`);
  }

  return { content, frontmatter: frontmatter as PageFrontmatter };
}

/**
 * Reads and compiles one .mdx page. Cached per request so generateMetadata
 * and the page component (both calling this for the same slug) only pay
 * for one actual MDX compile.
 */
export const loadPage = cache(
  async (slug: string[] | undefined): Promise<LoadedPage | null> => {
    const filePath = slugToFile(slug);
    let source: string;
    try {
      source = fs.readFileSync(filePath, "utf-8");
    } catch {
      return null;
    }
    return evaluatePage(source, `${slug?.join("/") || "index"}.mdx`);
  }
);
