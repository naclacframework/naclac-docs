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

/** The destination for `pathname` from the first matching pattern, or null. */
export function matchRedirect(patterns: RedirectPattern[], pathname: string): string | null {
  for (const pattern of patterns) {
    const { regex, names } = compile(pattern.source);
    const match = regex.exec(pathname);
    if (match) return fill(pattern.destination, names, match.slice(1));
  }
  return null;
}
