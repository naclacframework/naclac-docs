import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allSlugs, findAdjacentPages, findRedirect, findGroupFirstPage, findPageMeta, getSiteConfig, readPageSource } from "@/content/nav";
import { loadPage } from "@/content/mdx-loader";
import { ContextMenu } from "@/components/context-menu";
import { Feedback } from "@/components/feedback";
import { MintContent, MintPageHeader, MintPagination } from "@/components/mint/page-parts";

export function generateStaticParams() {
  return allSlugs();
}

interface DocPageProps {
  params: Promise<{ slug?: string[] }>;
}

export async function generateMetadata({
  params,
}: DocPageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) return {};
  return {
    title: page.frontmatter.title,
    description: page.frontmatter.description,
  };
}

export default async function DocPage({
  params,
}: DocPageProps) {
  const { slug } = await params;
  const moved = findRedirect(slug);
  if (moved) {
    return (
      <>
        <meta httpEquiv="refresh" content={`0;url=${moved.destination}`} />
        <p>
          This page has moved to <a href={moved.destination}>{moved.destination}</a>.
        </p>
      </>
    );
  }
  const page = await loadPage(slug);
  if (!page) notFound();
  const hasExamples = /<(Request|Response)Example[\s>]/.test(readPageSource(slug?.join("/") || "index") ?? "");
  const marker = hasExamples ? <span hidden data-api-examples="" /> : null;

  const site = getSiteConfig();
  const meta = findPageMeta(slug);
  const groupHome = meta ? findGroupFirstPage(meta.tab, meta.group, slug) : undefined;
  const { prev, next } = findAdjacentPages(slug);
  const isBreadcrumbs = site.styling?.eyebrows === "breadcrumbs";

  if (site.theme === "mint") {
    return (
      <>
        {marker}
        <MintPageHeader
          eyebrow={meta?.group}
          title={page.frontmatter.title}
          description={page.frontmatter.description}
          contextualOptions={site.contextualOptions}
        />
        <MintContent>{page.content}</MintContent>
        <MintPagination prev={prev} next={next} />
      </>
    );
  }

  return (
    <article className="max-w-none">
      {marker}
      <header id="header" className="relative leading-none mb-6">
        <div className="mt-0.5 space-y-1">
          {meta && (
            isBreadcrumbs ? (
              <nav aria-label="Breadcrumb">
                <ol className="breadcrumb-list flex flex-row items-center gap-1.5 list-none m-0 p-0">
                  <li
                    className="breadcrumb-item inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400"
                    data-breadcrumb-title={meta.group}
                    aria-current="page"
                  >
                    {meta.group}
                  </li>
                </ol>
              </nav>
            ) : (
              <p className="mb-1 text-sm font-semibold">
                {groupHome ? (
                  <Link
                    href={`/${groupHome.slug.join("/")}`}
                    className="not-prose text-primary no-underline transition-opacity hover:opacity-80 dark:text-primary-light"
                  >
                    {meta.group}
                  </Link>
                ) : (
                  <span className="text-primary dark:text-primary-light">{meta.group}</span>
                )}
              </p>
            )
          )}
          <div className="flex flex-col sm:flex-row items-start sm:items-center relative gap-2 min-w-0">
            {page.frontmatter.title && (
              <h1
                id="page-title"
                className="text-3xl sm:text-4xl text-gray-900 tracking-tight dark:text-gray-200 [overflow-wrap:anywhere] font-medium"
              >
                {page.frontmatter.title}
              </h1>
            )}
            <ContextMenu options={site.contextualOptions} />
          </div>
        </div>
        {page.frontmatter.description && (
          <div className="mt-2 text-lg text-gray-600 dark:text-gray-400">
            <p>{page.frontmatter.description}</p>
          </div>
        )}
      </header>

      <div
        id="content"
        className="mdx-content relative prose prose-gray dark:prose-invert max-w-none"
      >
        {page.content}
      </div>

      <Feedback />

      {(prev || next) && (
        <nav
          id="pagination"
          aria-label="Pagination"
          className="not-prose mt-6 grid sm:grid-cols-2 gap-4"
        >
          {prev ? (
            <Link
              href={prev.id === "index" ? "/" : `/${prev.slug.join("/")}`}
              rel="prev"
              data-component-part="pagination-prev"
              className="group flex items-center min-w-0 border border-gray-200/70 dark:border-gray-800/70 rounded-xl py-3 px-4 hover:border-gray-300 dark:hover:border-gray-700 transition-colors"
            >
              <div className="space-y-1 min-w-0 max-w-full">
                <div
                  className="truncate font-medium text-gray-900 dark:text-gray-200"
                  data-component-part="pagination-title"
                >
                  {prev.title}
                </div>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 gap-x-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="size-2.5 shrink-0 text-gray-400 dark:text-gray-600 group-hover:text-gray-500 dark:group-hover:text-gray-500"
                    data-component-part="pagination-chevron"
                  >
                    <path d="M11.5 15.25L5.25 9L11.5 2.75" />
                  </svg>
                  <span className="font-medium" data-component-part="pagination-label">Previous</span>
                </div>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {next ? (
            <Link
              href={next.id === "index" ? "/" : `/${next.slug.join("/")}`}
              rel="next"
              data-component-part="pagination-next"
              className="group flex items-center min-w-0 border border-gray-200/70 dark:border-gray-800/70 rounded-xl py-3 px-4 hover:border-gray-300 dark:hover:border-gray-700 justify-end text-right transition-colors"
            >
              <div className="space-y-1 min-w-0 max-w-full">
                <div
                  className="truncate font-medium text-gray-900 dark:text-gray-200 text-right"
                  data-component-part="pagination-title"
                >
                  {next.title}
                </div>
                <div className="flex items-center justify-end text-sm text-gray-500 dark:text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 gap-x-1">
                  <span className="font-medium" data-component-part="pagination-label">Next</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="size-2.5 shrink-0 text-gray-400 dark:text-gray-600 group-hover:text-gray-500 dark:group-hover:text-gray-500"
                    data-component-part="pagination-chevron"
                  >
                    <path d="M6.5 2.75L12.75 9L6.5 15.25" />
                  </svg>
                </div>
              </div>
            </Link>
          ) : (
            <div />
          )}
        </nav>
      )}
    </article>
  );
}
 