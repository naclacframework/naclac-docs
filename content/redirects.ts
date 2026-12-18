// Reads the `redirects` of docs.json: pages that moved. Exact sources are
// served as pages that forward the visitor to the destination; sources with a
// wildcard or parameter are matched by the 404 page in the browser.
import fs from "node:fs";
import path from "node:path";
import { CONTENT_DIR } from "./config";
import { validatePattern, type RedirectPattern } from "./redirect-match";

export type Redirect = {
  slug: string[];
  destination: string;
};

export type Redirects = { exact: Redirect[]; patterns: RedirectPattern[] };

let cached: Redirects | null = null;

function readList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "object" && value !== null && typeof (value as { $ref?: unknown }).$ref === "string") {
    const ref = (value as { $ref: string }).$ref;
    const root = path.resolve(CONTENT_DIR);
    const file = path.resolve(root, ref);
    if (file !== root && !file.startsWith(root + path.sep)) {
      throw new Error(`docs.json redirects: "${ref}" points outside the docs folder.`);
    }
    let text: string;
    try {
      text = fs.readFileSync(file, "utf-8");
    } catch {
      throw new Error(`docs.json redirects: "${ref}" does not exist.`);
    }
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error(`docs.json redirects: "${ref}" must contain a list.`);
    return parsed;
  }
  throw new Error('docs.json "redirects" must be a list of { "source", "destination" } entries.');
}

/**
 * Returns the redirects of docs.json. `pageIds` are the ids of the pages that
 * exist; a redirect whose source is one of them is an error, since the
 * page and the redirect would claim the same address.
 */
export function getRedirects(docsJson: { redirects?: unknown }, pageIds: Set<string>): Redirects {
  if (cached) return cached;
  if (docsJson.redirects === undefined) return (cached = { exact: [], patterns: [] });

  const seen = new Set<string>();
  const patterns: RedirectPattern[] = [];
  const exact: Redirect[] = [];
  readList(docsJson.redirects).forEach((entry, index) => {
    const where = `docs.json redirects[${index}]`;
    const item = entry as { source?: unknown; destination?: unknown };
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
  return (cached = { exact, patterns });
}
