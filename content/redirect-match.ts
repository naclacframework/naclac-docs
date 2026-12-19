// Matching of docs.json redirect patterns (`/old/*`, `/v1/:page`, `/v1/:rest*`)
// against a request path. Pure functions, shared by the build-time validation
// and the 404 page that forwards visitors in the browser.

export type RedirectPattern = { source: string; destination: string };

type Compiled = { regex: RegExp; names: string[] };

function escapeSegment(segment: string): string {
  return segment.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

function compile(source: string): Compiled {
  const names: string[] = [];
  const body = source
    .split("/")
    .slice(1)
    .map((segment) => {
      if (segment === "*") {
        names.push("*");
        return "(.*)";
      }
      const param = /^:([A-Za-z_]\w*)(\*?)$/.exec(segment);
      if (param) {
        names.push(param[1]);
        return param[2] ? "(.*)" : "([^/]+)";
      }
      if (/[:*]/.test(segment)) {
        throw new Error(`"${source}": a wildcard must be a whole path segment (/*, /:name or /:name*).`);
      }
      return escapeSegment(segment);
    })
    .join("/");
  return { regex: new RegExp(`^/${body}/?$`), names };
}

function fill(destination: string, names: string[], values: string[]): string {
  return destination
    .replace(/:([A-Za-z_]\w*)\*?/g, (_whole, name: string) => {
      const index = names.indexOf(name);
      if (index === -1) throw new Error(`"${destination}": ":${name}" is not a parameter of the source.`);
      return values[index];
    })
    .replace(/\*/g, () => {
      const index = names.indexOf("*");
      if (index === -1) throw new Error(`"${destination}": "*" needs a "*" in the source.`);
      return values[index];
    });
}

/** Throws when the pattern cannot be compiled or its destination uses something the source does not capture. */
export function validatePattern(pattern: RedirectPattern): void {
  const { names } = compile(pattern.source);
  fill(pattern.destination, names, names.map(() => ""));
}

/**
 * The concrete source paths of `pattern` whose destination is one of `pageIds`,
 * so each can be served as a page without JavaScript. Returns null when the
 * pattern cannot be inverted: an external destination, a destination without
 * parameters, or a source parameter the destination does not carry.
 */
export function expandPattern(pattern: RedirectPattern, pageIds: Iterable<string>): string[] | null {
  if (!pattern.destination.startsWith("/")) return null;
  let target: Compiled;
  let source: Compiled;
  try {
    target = compile(pattern.destination);
    source = compile(pattern.source);
  } catch {
    return null;
  }
  if (target.names.length === 0 || !source.names.every((name) => target.names.includes(name))) return null;

  const sources: string[] = [];
  for (const id of pageIds) {
    const path = id === "index" ? "/" : `/${id}`;
    const match = target.regex.exec(path);
    if (!match) continue;
    const concrete = fill(pattern.source, target.names, match.slice(1));
    if (matchRedirect([pattern], concrete) === path) sources.push(concrete.replace(/\/+$/, "") || "/");
  }
  return sources;
}

/** The destination for `pathname` from the first matching pattern, or null. */
export function matchRedirect(patterns: RedirectPattern[], pathname: string): string | null {
  for (const pattern of patterns) {
    const { regex, names } = compile(pattern.source);
    const match = regex.exec(pathname);
    if (match) return fill(pattern.destination, names, match.slice(1));
  }
  return null;
}
