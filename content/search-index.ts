// Builds the site-wide search index served at /search-index.json: for every
// page in docs.json, its location in the navigation plus its heading-delimited
// text sections, compiled with the same MDX pipeline that renders the page.
import { evaluatePage } from "./mdx-loader";
import { getAllFlatPages, readPageSource } from "./nav";
import type { SearchSection } from "@/mdx/rehype-search-sections";

export type SearchIndexEntry = {
  title: string;
  description: string | null;
  href: string;
  tab: string;
  group: string;
  sections: SearchSection[];
};

export async function buildSearchIndex(): Promise<SearchIndexEntry[]> {
  const entries: SearchIndexEntry[] = [];
  for (const page of getAllFlatPages()) {
    const source = readPageSource(page.id);
    if (source === null) throw new Error(`Page "${page.id}" has no source to index.`);
    const sections: SearchSection[] = [];
    const { frontmatter } = await evaluatePage(source, `${page.id}.mdx`, sections);
    entries.push({
      title: frontmatter.title ?? page.title,
      description: page.description ?? null,
      href: page.id === "index" ? "/" : `/${page.slug.join("/")}`,
      tab: page.tab,
      group: page.group,
      sections,
    });
  }
  return entries;
}
