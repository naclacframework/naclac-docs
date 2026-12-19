// Reads the `redirects` of docs.json: pages that moved. Exact sources are
// served as pages that forward the visitor to the destination; sources with a
// wildcard or parameter are matched by the 404 page in the browser.
import { expandPattern, matchRedirect, validatePattern, type RedirectPattern } from "./redirect-match";

export type Redirect = {
  slug: string[];
  destination: string;
};

export type Redirects = { exact: Redirect[]; patterns: RedirectPattern[]; jsOnly: RedirectPattern[] };

let cached: Redirects | null = null;

function readList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  throw new Error('docs.json "redirects" must be a list of { "source", "destination" } entries.');
}

/**
 * Returns the redirects of docs.json. `pageIds` are the ids of the pages that
 * exist; a redirect whose source is one of them is an error, since the
 * page and the redirect would claim the same address.
 */
export function getRedirects(docsJson: { redirects?: unknown }, pageIds: Set<string>): Redirects {
  if (cached) return cached;
  if (docsJson.redirects === undefined) return (cached = { exact: [], patterns: [], jsOnly: [] });

  const seen = new Set<string>();
  const permanent: string[] = [];
  const patterns: RedirectPattern[] = [];
  const exact: Redirect[] = [];
  readList(docsJson.redirects).forEach((entry, index) => {
    const where = `docs.json redirects[${index}]`;
    const item = entry as { source?: unknown; destination?: unknown; permanent?: unknown };
    if (item?.permanent !== undefined && typeof item.permanent !== "boolean") {
      throw new Error(`${where}: "permanent" must be true or false.`);
    }
    if (item?.permanent === true && typeof item.source === "string") permanent.push(item.source);
    if (typeof item?.source !== "string" || typeof item.destination !== "string") {
      throw new Error(`${where}: needs a "source" and a "destination" string.`);
    }
    if (!item.source.startsWith("/")) throw new Error(`${where}: source "${item.source}" must start with "/".`);
    if (!item.destination.startsWith("/") && !/^https?:\/\//.test(item.destination)) {
      throw new Error(`${where}: destination "${item.destination}" must start with "/" or "http(s)://".`);
    }
    if (/[:*]/.test(item.source)) {
      try {
        validatePattern({ source: item.source, destination: item.destination });
      } catch (error) {
        throw new Error(`${where}: ${(error as Error).message}`);
      }
      patterns.push({ source: item.source, destination: item.destination });
      return;
    }
    const id = item.source.replace(/^\/+|\/+$/g, "");
    if (id === "") throw new Error(`${where}: the root path "/" cannot be redirected.`);
    if (pageIds.has(id) || id === "index") {
      throw new Error(`${where}: source "${item.source}" is also a page. Remove the redirect or the page.`);
    }
    if (seen.has(id)) throw new Error(`${where}: source "${item.source}" is listed twice.`);
    seen.add(id);
    exact.push({ slug: id.split("/"), destination: item.destination });
  });
  const jsOnly: RedirectPattern[] = [];
  for (const pattern of patterns) {
    const sources = expandPattern(pattern, pageIds);
    if (sources === null) {
      jsOnly.push(pattern);
      continue;
    }
    for (const source of sources) {
      const id = source.replace(/^\/+/, "");
      if (id === "" || pageIds.has(id) || seen.has(id)) continue;
      seen.add(id);
      const destination = matchRedirect([pattern], source);
      if (destination === null) continue;
      exact.push({ slug: id.split("/"), destination });
    }
  }
  if (permanent.length > 0) {
    console.warn(
      `Warning: docs.json redirects ${permanent.map((source) => `"${source}"`).join(", ")} set "permanent", but a static export cannot send a 301; visitors are forwarded with a page instead.`
    );
  }
  if (jsOnly.length > 0) {
    console.warn(
      `Warning: docs.json redirects ${jsOnly.map((p) => `"${p.source}"`).join(", ")} cannot be written as pages, so they only work with JavaScript enabled.`
    );
  }
  return (cached = { exact, patterns, jsOnly });
}
