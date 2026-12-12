// Client-side ranking over the /search-index.json entries: every query word
// must occur in a page or one of its sections, and results are ordered by
// where the words occur (heading before page title before body text).
import type { SearchIndexEntry } from "@/content/search-index";

export type SearchHit = {
  key: string;
  kind: "page" | "section";
  title: string;
  crumbs: string[];
  href: string;
  score: number;
};

export function queryTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

function wordStart(haystack: string, term: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(haystack);
}

function countOccurrences(haystack: string, term: string): number {
  let count = 0;
  let from = haystack.indexOf(term);
  while (from !== -1 && count < 3) {
    count += 1;
    from = haystack.indexOf(term, from + term.length);
  }
  return count;
}

export function searchIndex(index: SearchIndexEntry[], query: string, limit: number): SearchHit[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const phrase = terms.join(" ");
  const hits: SearchHit[] = [];

  index.forEach((page, pageIndex) => {
    const pageTitle = page.title.toLowerCase();
    const description = (page.description ?? "").toLowerCase();

    page.sections.forEach((section, sectionIndex) => {
      const isPageLevel = section.heading === null;
      const heading = (isPageLevel ? page.title : (section.heading ?? "")).toLowerCase();
      const body = (isPageLevel ? `${description} ${section.text}` : section.text).toLowerCase();

      let score = 0;
      for (const term of terms) {
        let termScore = 0;
        if (heading.includes(term)) termScore += wordStart(heading, term) ? 14 : 10;
        if (!isPageLevel && pageTitle.includes(term)) termScore += 3;
        const occurrences = countOccurrences(body, term);
        if (occurrences > 0) termScore += occurrences >= 3 ? 2 : 1;
        if (termScore === 0) return;
        score += termScore;
      }
      if (terms.length > 1) {
        if (heading.includes(phrase)) score += 12;
        if (body.includes(phrase)) score += 4;
      }

      const href = isPageLevel ? page.href : `${page.href}#${section.anchor}`;
      hits.push({
        key: `${pageIndex}:${sectionIndex}`,
        kind: isPageLevel ? "page" : "section",
        title: isPageLevel ? page.title : (section.heading ?? ""),
        crumbs: isPageLevel ? [page.tab, page.group] : [page.title, section.heading ?? ""],
        href,
        score,
      });
    });
  });

  return hits
    .map((hit, order) => ({ hit, order }))
    .sort((a, b) => b.hit.score - a.hit.score || a.order - b.order)
    .slice(0, limit)
    .map(({ hit }) => hit);
}
