// Finds the `import Name from "/snippets/file.mdx"` lines of an MDX source so
// the loader can turn each one into a component that renders that file.
import path from "node:path";

export type SnippetImport = {
  local: string;
  /** Path of the snippet relative to the content root, with forward slashes. */
  name: string;
};

const IMPORT_LINE = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+(["'])(.+?)\2\s*;?\s*$/;
const FENCE = /^(\s*)(`{3,}|~{3,})/;

/**
 * Returns the source with its import lines blanked (so error line numbers
 * stay correct) and the snippets they import. Only default imports of
 * `.mdx` files are supported; anything else throws an error naming the line.
 */
export function parseSnippetImports(
  source: string,
  sourceName: string
): { source: string; imports: SnippetImport[] } {
  const lines = source.split("\n");
  const imports: SnippetImport[] = [];
  let fence: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const marker = FENCE.exec(lines[i]);
    if (marker) {
      if (fence === null) fence = marker[2][0];
      else if (marker[2][0] === fence) fence = null;
      continue;
    }
    if (fence !== null || !/^import\b/.test(lines[i])) continue;

    const where = `${sourceName}:${i + 1}`;
    const match = IMPORT_LINE.exec(lines[i].trimEnd());
    if (!match) {
      throw new Error(`${where}: unsupported import. Use a single line: import Name from "/snippets/file.mdx".`);
    }
    const target = match[3];
    if (!target.endsWith(".mdx")) {
      throw new Error(`${where}: "${target}" cannot be imported; only .mdx snippets are supported.`);
    }
    const resolved = target.startsWith("/")
      ? path.posix.normalize(target.slice(1))
      : path.posix.normalize(path.posix.join(path.posix.dirname(sourceName), target));
    if (resolved.startsWith("..")) {
      throw new Error(`${where}: "${target}" points outside the docs folder.`);
    }
    imports.push({ local: match[1], name: resolved });
    lines[i] = "";
  }

  return { source: lines.join("\n"), imports };
}
