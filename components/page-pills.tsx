// The small labels at the end of a sidebar entry: "deprecated", the HTTP
// method of an API page, and a page's frontmatter `tag`.
import type { NavPage } from "@/content/nav";
import { METHOD_STYLES } from "@/mdx/api-components";

const PILL = "shrink-0 rounded-md px-1 py-0.5 text-[10px] font-bold leading-none";

export function PagePills({ page }: { page: NavPage }) {
  const methodStyle = page.method === undefined ? undefined : METHOD_STYLES[page.method];
  if (page.method !== undefined && methodStyle === undefined) {
    throw new Error(`Page "${page.id}" has an unknown API method "${page.method}".`);
  }
  if (!page.deprecated && !page.method && !page.tag) return null;
  return (
    <span className="ml-auto flex shrink-0 items-center gap-1">
      {page.tag && <span className={`${PILL} bg-primary/10 text-primary dark:text-primary-light`}>{page.tag}</span>}
      {page.deprecated && <span className={`${PILL} bg-orange-500/15 text-orange-700 dark:text-orange-400`}>deprecated</span>}
      {page.method && <span className={`${PILL} ${methodStyle}`}>{page.method}</span>}
    </span>
  );
}
