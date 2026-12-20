// Page-level pieces of the `mint` theme: the title block above the MDX
// content, the previous/next links below it, and the site footer.
import type { ReactNode } from "react";
import Link from "next/link";
import type { ContextualOption, FlatPage, FooterColumn } from "@/content/nav";
import { FooterLinks } from "@/components/footer-links";
import { ContextMenu } from "@/components/context-menu";
import { renderInlineMarkdown } from "@/mdx/inline-markdown";

export function MintPageHeader({
  eyebrow,
  title,
  description,
  contextualOptions,
}: {
  eyebrow?: string;
  title?: string;
  description?: string;
  contextualOptions: ContextualOption[];
}) {
  return (
    <header id="header" data-layout-item="page-header" className="relative leading-none @container/page-header">
      <div className="mt-0.5 space-y-2.5">
        {eyebrow && (
          <div className="eyebrow h-5 text-primary dark:text-primary-light text-sm font-semibold">{eyebrow}</div>
        )}
        <div className="flex flex-col sm:flex-row items-start sm:items-center relative gap-2 min-w-0">
          {title && (
            <h1
              id="page-title"
              className="text-3xl sm:text-4xl text-gray-900 tracking-tight dark:text-gray-200 [overflow-wrap:anywhere] font-semibold"
            >
              {title}
            </h1>
          )}
          <ContextMenu
            options={contextualOptions}
            className="items-center shrink-0 min-w-[156px] justify-end ml-auto hidden @[520px]/page-header:flex"
          />
        </div>
      </div>
      {description && (
        <div className="mt-2 text-lg prose prose-gray dark:prose-invert [&>*]:[overflow-wrap:anywhere]">
          {description.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index}>{renderInlineMarkdown(paragraph)}</p>
          ))}
        </div>
      )}
      <ContextMenu
        options={contextualOptions}
        className="flex items-center shrink-0 min-w-[156px] mt-3 @[520px]/page-header:hidden"
      />
    </header>
  );
}

export function MintContent({ children }: { children: ReactNode }) {
  return (
    <div
      id="content"
      className="mdx-content @container/columns-container relative mt-8 prose prose-gray dark:prose-invert [contain:inline-size] isolate empty:hidden mb-14"
    >
      {children}
    </div>
  );
}

function pageHref(page: FlatPage): string {
  return page.id === "index" ? "/" : `/${page.slug.join("/")}`;
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 3 6"
      aria-hidden="true"
      className={
        "h-1.5 shrink-0 stroke-gray-400 overflow-visible group-hover:stroke-gray-600 dark:group-hover:stroke-gray-300" +
        (direction === "right" ? " rotate-180" : "")
      }
    >
      <path d="M3 0L0 3L3 6" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MintPagination({ prev, next }: { prev?: FlatPage; next?: FlatPage }) {
  if (!prev && !next) return null;
  return (
    <nav
      id="pagination"
      data-layout-item="pagination"
      aria-label="Pagination"
      className="px-0.5 flex items-center gap-6 text-sm font-semibold text-gray-700 dark:text-gray-200"
    >
      {prev && (
        <Link
          href={pageHref(prev)}
          rel="prev"
          aria-label={`Previous: ${prev.title}`}
          className="group flex items-center min-w-0 gap-3 rounded-sm"
        >
          <Chevron direction="left" />
          <div className="truncate group-hover:text-gray-900 dark:group-hover:text-white">{prev.title}</div>
        </Link>
      )}
      {next && (
        <Link
          href={pageHref(next)}
          rel="next"
          aria-label={`Next: ${next.title}`}
          className="group flex items-center min-w-0 gap-3 rounded-sm ml-auto"
        >
          <div className="truncate group-hover:text-gray-900 dark:group-hover:text-white">{next.title}</div>
          <Chevron direction="right" />
        </Link>
      )}
    </nav>
  );
}

const SOCIAL_ICONS: Record<string, string> = {
  x: "brands/x-twitter",
  twitter: "brands/x-twitter",
  website: "solid/earth-americas",
  "earth-americas": "solid/earth-americas",
  podcast: "solid/podcast",
};

function socialIconUrl(key: string): string {
  const path = SOCIAL_ICONS[key] ?? `brands/${key}`;
  return `https://d3gk2c5xim1je2.cloudfront.net/fontawesome/v7.2.0/${path}.svg`;
}

export function MintFooter({ socials, links }: { socials?: Record<string, string>; links?: FooterColumn[] }) {
  const entries = Object.entries(socials ?? {});
  return (
    <footer
      id="footer"
      data-layout-item="footer"
      className="flex gap-12 justify-between pt-10 border-t border-gray-100 sm:flex dark:border-gray-800/50 pb-28 mt-[86px] sm:max-[1024px]:mt-[94px]"
    >
      <div className="flex gap-6 flex-wrap">
        {entries.map(([key, href]) => {
          const iconUrl = socialIconUrl(key.toLowerCase());
          return (
            <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="h-fit">
              <span className="sr-only">{key}</span>
              <svg
                className="w-5 h-5 bg-gray-400 dark:bg-gray-500 hover:bg-gray-500 dark:hover:bg-gray-400"
                aria-hidden="true"
                style={{
                  maskImage: `url("${iconUrl}")`,
                  WebkitMaskImage: `url("${iconUrl}")`,
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "center",
                  WebkitMaskPosition: "center",
                }}
              />
            </a>
          );
        })}
      </div>
      {links && links.length > 0 && <FooterLinks columns={links} />}
    </footer>
  );
}
