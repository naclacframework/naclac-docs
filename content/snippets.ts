// Finds the import lines of an MDX source that pull in snippets, and reads
// the `.jsx` snippets a page imports so they can be compiled with the page.
import fs from "node:fs";
import path from "node:path";

export type SnippetImport = {
  local: string;
  /** Path of the snippet relative to the content root, with forward slashes. */
  name: string;
};

export type JsxImport = {
  names: string[];
  /** Path of the `.jsx` file relative to the content root, with forward slashes. */
  file: string;
};

const DEFAULT_IMPORT = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+(["'])(.+?)\2\s*;?\s*$/;
const NAMED_IMPORT = /^import\s*\{([^}]*)\}\s*from\s*(["'])(.+?)\2\s*;?\s*$/;
const IMPORT_STATEMENT = /^import\s[\s\S]*?\sfrom\s+(["'])([^"']+)\1;?[ \t]*\r?\n?/gm;
const FENCE = /^(\s*)(`{3,}|~{3,})/;
const SUPPORTED = 'Use a single line: import Name from "/snippets/file.mdx" or import { Name } from "/snippets/file.jsx".';

function resolveInside(target: string, importerName: string, where: string): string {
  const resolved = target.startsWith("/")
    ? path.posix.normalize(target.slice(1))
    : path.posix.normalize(path.posix.join(path.posix.dirname(importerName), target));
  if (resolved.startsWith("..")) {
    throw new Error(`${where}: "${target}" points outside the docs folder.`);
  }
  return resolved;
}

/**
 * Returns the source with its import lines blanked (so error line numbers
 * stay correct), the `.mdx` snippets imported by default import and the
 * `.jsx` files imported by name. Anything else throws an error naming the
 * line.
 */
export function parseSnippetImports(
  source: string,
  sourceName: string
): { source: string; imports: SnippetImport[]; jsx: JsxImport[] } {
  const lines = source.split("\n");
  const imports: SnippetImport[] = [];
  const jsx: JsxImport[] = [];
  let fence: { char: string; length: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const marker = FENCE.exec(lines[i]);
    if (marker) {
      if (fence === null) fence = { char: marker[2][0], length: marker[2].length };
      else if (marker[2][0] === fence.char && marker[2].length >= fence.length && lines[i].slice(marker[0].length).trim() === "") {
        fence = null;
      }
      continue;
    }
    if (fence !== null || !/^import\b/.test(lines[i])) continue;

    const where = `${sourceName}:${i + 1}`;
    const text = lines[i].trimEnd();
    const named = NAMED_IMPORT.exec(text);
    if (named) {
      const target = named[3];
      if (!target.endsWith(".jsx") && !target.endsWith(".mdx")) {
        throw new Error(`${where}: "${target}" cannot be imported by name; only .jsx and .mdx snippets can.`);
      }
      const names = named[1].split(",").map((name) => name.trim()).filter(Boolean);
      if (names.length === 0 || names.some((name) => !/^[A-Za-z_$][\w$]*$/.test(name))) {
        throw new Error(`${where}: import plain names only; "as" renames are not supported.`);
      }
      jsx.push({ names, file: resolveInside(target, sourceName, where) });
      lines[i] = "";
      continue;
    }
    const match = DEFAULT_IMPORT.exec(text);
    if (!match) throw new Error(`${where}: unsupported import. ${SUPPORTED}`);
    const target = match[3];
    if (!target.endsWith(".mdx")) {
      throw new Error(`${where}: "${target}" cannot be default-imported; only .mdx snippets can.`);
    }
    imports.push({ local: match[1], name: resolveInside(target, sourceName, where) });
    lines[i] = "";
  }

  return { source: lines.join("\n"), imports, jsx };
}

/**
 * Returns the source of the imported `.jsx` snippets, dependencies first,
 * ready to be appended to a page so its `export const` components are
 * declared by the page. Imports of `react` are dropped (the hooks are
 * provided to every page); any other import is an error, since a snippet can
 * only use what the renderer ships.
 */
export function readJsxSnippets(imports: JsxImport[], importerName: string, contentDir: string): string {
  const done = new Set<string>();
  const out: string[] = [];

  const visit = (file: string, requested: string[], importer: string, stack: string[]) => {
    if (stack.includes(file)) throw new Error(`Snippet import cycle: ${[...stack, file].join(" -> ")}.`);
    let text: string;
    try {
      text = fs.readFileSync(path.join(contentDir, file), "utf-8").replace(/\r\n/g, "\n");
    } catch {
      throw new Error(`${importer}: snippet ${file} does not exist.`);
    }
    if (file.endsWith(".mdx") && !/^\s*(export|import)\b/.test(text)) {
      throw new Error(`${importer}: ${file} has page content; import it with a default import (import Name from "${file}") to render it.`);
    }
    for (const name of requested) {
      if (!new RegExp(`^export\\s+(?:const|function|class)\\s+${name}\\b`, "m").test(text)) {
        throw new Error(`${importer}: ${file} does not export "${name}".`);
      }
    }
    if (done.has(file)) return;
    const body = text.replace(IMPORT_STATEMENT, (statement, _quote, target: string) => {
      if (target === "react") return "";
      if (target.endsWith(".jsx") && (target.startsWith("/") || target.startsWith("."))) {
        const dependency = resolveInside(target, file, file);
        const names = [...statement.matchAll(/[{,]\s*([A-Za-z_$][\w$]*)\s*(?=[,}])/g)].map((m) => m[1]);
        visit(dependency, names, file, [...stack, file]);
        return "";
      }
      throw new Error(`${file}: imports "${target}", which is not available. A .jsx snippet can import only react and other .jsx snippets.`);
    });
    done.add(file);
    out.push(body);
  };

  for (const entry of imports) visit(entry.file, entry.names, importerName, [importerName]);
  return out.join("\n\n");
}
