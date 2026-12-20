import fs from "node:fs";
import path from "node:path";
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
import {
  Badge,
  Column,
  ColorItem,
  ColorRoot,
  ColorRow,
  Danger,
  ExampleBlock,
  Expandable,
  FramedContent,
  Icon,
  Panel,
  ParamField,
  Prompt,
  ResponseField,
  Tile,
  Tooltip,
  TreeFile,
  TreeFolder,
  TreeRoot,
  UpdateEntry,
  Visibility,
} from "@/mdx/extra-components";
import { ApiEndpoint, ApiSection } from "@/mdx/api-components";
import { ApiResponseItem, ApiResponses } from "@/mdx/api-response";
import { Table as DocsTable } from "@/mdx/table-component";
import { treeChildren } from "@/mdx/tree-list";
import { CONTENT_DIR } from "./config";
import { readPageSource, getSiteConfig } from "./nav";
import { applyVariables } from "./docs-json.mjs";
import { parseSnippetImports, readJsxSnippets } from "./snippets";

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

function Tree({ children, ...props }: ComponentProps<typeof TreeRoot>) {
  return <TreeRoot {...props}>{treeChildren(children)}</TreeRoot>;
}
Tree.Folder = TreeFolder;
Tree.File = TreeFile;

function Color(props: ComponentProps<typeof ColorRoot>) {
  return <ColorRoot {...props} />;
}
Color.Row = ColorRow;
Color.Item = ColorItem;

// Built here (a server file), not inside the "use client" module — a plain
// object grouping multiple client-component references, when exported
// directly from a "use client" file and read from server code, collapses
// to a single opaque client reference (every property lookup returns
// undefined). Individual named imports don't have that problem.
const mdxComponents: NonNullable<Parameters<typeof evaluate>[0]["components"]> = {
  Accordion,
  AccordionGroup,
  ApiEndpoint,
  ApiResponseItem,
  ApiResponses,
  ApiSection,
  Card,
  CardGroup,
  CodeGroup,
  Columns: CardGroup,
  Column,
  Color,
  Prompt,
  Table: DocsTable,
  Steps,
  Step: StepItem,
  Tabs,
  Tab: TabItem,
  Note,
  Info,
  Tip,
  Warning,
  Check,
  Danger,
  Badge,
  Expandable,
  Frame: FramedContent,
  Panel,
  ParamField,
  ResponseField,
  RequestExample: ExampleBlock,
  ResponseExample: ExampleBlock,
  Tile,
  Tooltip,
  Tree,
  FileTree: Tree,
  Update: UpdateEntry,
  Visibility,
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
  searchSink?: SearchSection[],
  scope: Record<string, unknown> = {},
  importStack: string[] = []
): Promise<LoadedPage> {
  const site = getSiteConfig();
  const iconLib = site.icons?.library ?? "fontawesome";
  const parsed = parseSnippetImports(applyVariables(source, site.variables), sourceName);
  source = parsed.source;
  if (parsed.jsx.length > 0) {
    source = `${source}\n\n${readJsxSnippets(parsed.jsx, sourceName, CONTENT_DIR)}\n`;
  }
  const stack = [...importStack, sourceName];
  const snippets = Object.fromEntries(
    parsed.imports.map(({ local, name }) => [local, snippetComponent(name, sourceName, stack)])
  );
  const components = {
    ...mdxComponents,
    ...snippets,
    Card: (props: any) => <Card iconLibrary={iconLib} {...props} />,
    Icon: (props: any) => <Icon iconLibrary={iconLib} {...props} />,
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

  const rejectApiFrontmatter = (frontmatter: Record<string, unknown>) => {
    for (const key of ["openapi", "asyncapi", "openapi-schema"]) {
      if (key in frontmatter) {
        throw new Error(`${sourceName}: the frontmatter "${key}" is not supported yet. Generate API pages from docs.json navigation instead.`);
      }
    }
  };

  if (definesInlineComponents(source)) {
    if (parsed.imports.length > 0) {
      throw new Error(`${sourceName}: a page that defines its own components cannot import snippets yet.`);
    }
    const result = await serialize({ source, options: { parseFrontmatter: true, mdxOptions } });
    if ("error" in result) {
      throw new Error(`Could not compile ${sourceName}: ${result.error.message}`);
    }
    rejectApiFrontmatter(result.frontmatter as Record<string, unknown>);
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
    options: { parseFrontmatter: true, mdxOptions, scope },
  });
  if (error) {
    throw new Error(`Could not compile ${sourceName}: ${error.message}`);
  }
  rejectApiFrontmatter(frontmatter as Record<string, unknown>);

  return { content, frontmatter: frontmatter as PageFrontmatter };
}

/**
 * Component for one imported snippet: renders the snippet's MDX with the
 * props it is used with available to it as variables. `importerName` and
 * `stack` name the importing files in the errors for a missing snippet or an
 * import cycle.
 */
function snippetComponent(name: string, importerName: string, stack: string[]) {
  return async function Snippet(props: Record<string, unknown>) {
    if (stack.includes(name)) {
      throw new Error(`Snippet import cycle: ${[...stack, name].join(" -> ")}.`);
    }
    let text: string;
    try {
      text = fs.readFileSync(path.join(CONTENT_DIR, name), "utf-8");
    } catch {
      throw new Error(`${importerName}: snippet ${name} does not exist.`);
    }
    const scope = Object.fromEntries(Object.entries(props).filter(([key]) => key !== "children"));
    return (await evaluatePage(text, name, undefined, scope, stack)).content;
  };
}

/**
 * Reads and compiles one .mdx page. Cached per request so generateMetadata
 * and the page component (both calling this for the same slug) only pay
 * for one actual MDX compile.
 */
export const loadPage = cache(
  async (slug: string[] | undefined): Promise<LoadedPage | null> => {
    const id = slug?.join("/") || "index";
    const source = readPageSource(id);
    if (source === null) return null;
    return evaluatePage(source, `${id}.mdx`);
  }
);
