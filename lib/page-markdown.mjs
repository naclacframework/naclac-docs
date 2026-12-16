// Converts one MDX docs page into plain Markdown for the "Copy page", "View
// as Markdown" and "Open in <AI>" actions. Documentation components are
// rewritten as Markdown conventions an LLM can read; anything this converter
// does not understand fails with the page and line instead of being dropped.

import fs from "node:fs";
import path from "node:path";

const CALLOUTS = new Map([
  ["Note", "NOTE"],
  ["Info", "NOTE"],
  ["Tip", "TIP"],
  ["Check", "TIP"],
  ["Warning", "WARNING"],
  ["Danger", "CAUTION"],
]);
const PASS_THROUGH = new Set(["Columns", "CardGroup", "CodeGroup", "Tabs", "AccordionGroup", "Steps"]);
const KNOWN = new Set([...CALLOUTS.keys(), ...PASS_THROUGH, "Step", "Tab", "Card", "Accordion"]);

const FENCE = /^(\s*)(`{3,}|~{3,})(.*)$/;
const TAG = /^\s*<(\/)?([A-Z][A-Za-z0-9]*)((?:\s[^>]*?)?)(\/)?>\s*$/;

export class MarkdownExportError extends Error {}

function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { data: {}, body: source };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;
    let value = pair[2].trim();
    if (/^(".*"|'.*')$/.test(value)) value = value.slice(1, -1);
    data[pair[1]] = value;
  }
  return { data, body: source.slice(match[0].length) };
}

function parseAttributes(text) {
  const attributes = {};
  for (const m of text.matchAll(/([A-Za-z][\w-]*)=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\})/g)) {
    attributes[m[1]] = m[2] ?? m[3] ?? m[4];
  }
  return attributes;
}

function dedent(lines) {
  const indents = lines.filter((l) => l.trim() !== "").map((l) => /^ */.exec(l)[0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(Math.min(cut, /^ */.exec(l)[0].length)));
}

function quote(lines) {
  return lines.map((l) => (l === "" ? ">" : `> ${l}`));
}

/**
 * Blanks the `import Name from "/snippets/file.mdx"` lines of the page and
 * returns the snippets they import, keyed by local name (value: path relative
 * to the content root). Only default imports of `.mdx` files are supported.
 */
function stripImports(lines, file, offset) {
  const out = [...lines];
  const snippets = new Map();
  let fence = null;
  for (let i = 0; i < out.length; i++) {
    const marker = FENCE.exec(out[i]);
    if (marker) {
      if (fence === null) fence = marker[2][0];
      else if (marker[2][0] === fence) fence = null;
      continue;
    }
    if (fence !== null || !/^import\b/.test(out[i])) continue;
    const where = `${file}:${offset + i + 1}`;
    const match = /^import\s+([A-Za-z_$][\w$]*)\s+from\s+(["'])(.+?)\2\s*;?\s*$/.exec(out[i].trimEnd());
    if (!match) {
      throw new MarkdownExportError(`${where}: unsupported import. Use a single line: import Name from "/snippets/file.mdx".`);
    }
    if (!match[3].endsWith(".mdx")) {
      throw new MarkdownExportError(`${where}: "${match[3]}" cannot be imported; only .mdx snippets are supported.`);
    }
    const resolved = match[3].startsWith("/")
      ? path.posix.normalize(match[3].slice(1))
      : path.posix.normalize(path.posix.join(path.posix.dirname(file), match[3]));
    if (resolved.startsWith("..")) {
      throw new MarkdownExportError(`${where}: "${match[3]}" points outside the docs folder.`);
    }
    snippets.set(match[1], resolved);
    out[i] = "";
  }
  return { lines: out, snippets };
}

function substituteProps(text, attrs) {
  if (Object.keys(attrs).length === 0) return text;
  let fence = null;
  return text
    .split("\n")
    .map((line) => {
      const marker = FENCE.exec(line);
      if (marker) {
        if (fence === null) fence = marker[2][0];
        else if (marker[2][0] === fence) fence = null;
        return line;
      }
      if (fence !== null) return line;
      return line.replace(/\{([A-Za-z_$][\w$]*)\}/g, (whole, key) => (key in attrs ? attrs[key] : whole));
    })
    .join("\n");
}

function pageLinkToMarkdown(href, pages) {
  const match = /^(\/[^)\s#?]*)((?:[#?][^)\s]*)?)$/.exec(href);
  if (!match) return href;
  const path = match[1] === "/" ? "/index" : match[1].replace(/\/$/, "");
  return pages.has(path.slice(1)) ? `${path}.md${match[2]}` : href;
}

function rewriteLinks(line, pages) {
  return line
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 === 1 ? part : part.replace(/\]\((\/[^)\s]*)\)/g, (_, href) => `](${pageLinkToMarkdown(href, pages)})`)
    )
    .join("");
}

function findFenceEnd(lines, start, marker, indent) {
  const closing = new RegExp(`^\\s{0,${Math.max(indent.length, 3)}}${marker[0]}{${marker.length},}\\s*$`);
  for (let j = start + 1; j < lines.length; j++) if (closing.test(lines[j])) return j;
  return -1;
}

function findClose(lines, start, name, location) {
  let depth = 1;
  for (let j = start + 1; j < lines.length; j++) {
    const fence = FENCE.exec(lines[j]);
    if (fence) {
      const end = findFenceEnd(lines, j, fence[2], fence[1]);
      if (end === -1) break;
      j = end;
      continue;
    }
    const tag = TAG.exec(lines[j]);
    if (!tag || tag[2] !== name) continue;
    if (tag[1]) depth -= 1;
    else if (!tag[4]) depth += 1;
    if (depth === 0) return j;
  }
  throw new MarkdownExportError(`${location(start)}: <${name}> is never closed.`);
}

function renderComponent(name, attrs, inner, context, location, lineNumber) {
  if (CALLOUTS.has(name)) {
    return ["", ...quote([`[!${CALLOUTS.get(name)}]`, "", ...renderLines(dedent(inner), context)]), ""];
  }
  if (PASS_THROUGH.has(name)) {
    const nested = name === "Steps" ? { ...context, steps: { count: 0 } } : context;
    return renderLines(dedent(inner), nested);
  }
  if (name === "Step") {
    const count = context.steps ? (context.steps.count += 1) : 1;
    const heading = attrs.title ? `**${count}. ${attrs.title}**` : `**${count}.**`;
    return ["", heading, "", ...renderLines(dedent(inner), context), ""];
  }
  if (name === "Tab") {
    if (!attrs.title) throw new MarkdownExportError(`${location(lineNumber)}: <Tab> needs a title.`);
    return ["", ...quote([`[tab] ${attrs.title}`, "", ...renderLines(dedent(inner), context)]), ""];
  }
  if (name === "Card") {
    const title = attrs.title ?? "";
    const label = attrs.href ? `[${title}](${pageLinkToMarkdown(attrs.href, context.pages)})` : title;
    return ["", ...quote([`[card] ${label}`, "", ...renderLines(dedent(inner), context)]), ""];
  }
  if (name === "Accordion") {
    return ["", `**${attrs.title ?? ""}**`, "", ...renderLines(dedent(inner), context), ""];
  }
  throw new MarkdownExportError(`${location(lineNumber)}: <${name}> is not supported in Markdown export.`);
}

function renderLines(lines, context) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const location = (n) => `${context.file}:${context.offset + (n ?? i) + 1}`;

    const fence = FENCE.exec(line);
    if (fence) {
      const end = findFenceEnd(lines, i, fence[2], fence[1]);
      if (end === -1) throw new MarkdownExportError(`${location(i)}: code fence is never closed.`);
      const strip = (l) => (l.startsWith(fence[1]) ? l.slice(fence[1].length) : l.trimStart());
      out.push(...lines.slice(i, end + 1).map(strip));
      i = end;
      continue;
    }

    if (/^\s*\{\/\*.*\*\/\}\s*$/.test(line)) continue;

    const tag = TAG.exec(line);
    if (tag) {
      const [, closing, name, attrText, selfClosing] = tag;
      if (closing) throw new MarkdownExportError(`${location(i)}: unexpected </${name}>.`);
      if (context.snippets.has(name)) {
        if (!selfClosing) {
          throw new MarkdownExportError(`${location(i)}: <${name}> is an imported snippet and cannot have children.`);
        }
        out.push(...renderSnippet(context.snippets.get(name), parseAttributes(attrText), context, location(i)));
        continue;
      }
      if (context.custom.has(name)) {
        if (!selfClosing) {
          throw new MarkdownExportError(
            `${location(i)}: <${name}> is declared by this page and has children; only self-closing page components are supported in Markdown export.`
          );
        }
        continue;
      }
      if (!KNOWN.has(name)) {
        throw new MarkdownExportError(`${location(i)}: <${name}> is not supported in Markdown export.`);
      }
      const attrs = parseAttributes(attrText);
      if (selfClosing) {
        out.push(...renderComponent(name, attrs, [], context, location, i));
        continue;
      }
      const end = findClose(lines, i, name, location);
      out.push(...renderComponent(name, attrs, lines.slice(i + 1, end), { ...context, offset: context.offset + i + 1 }, location, i));
      i = end;
      continue;
    }

    out.push(rewriteLinks(line, context.pages));
  }
  return out;
}

/**
 * Index of the last line of the JavaScript statement that starts at `start`
 * (an `export` line), or -1 when it never closes. Strings, template literals
 * (including `${}` expressions) and comments are skipped when counting
 * brackets.
 */
function findExportEnd(lines, start) {
  let depth = 0;
  const stack = [];
  let quote = null;
  let block = false;
  for (let i = start; i < lines.length; i++) {
    const text = lines[i];
    for (let k = 0; k < text.length; k++) {
      const c = text[k];
      if (block) {
        if (c === "*" && text[k + 1] === "/") {
          block = false;
          k += 1;
        }
        continue;
      }
      if (quote) {
        if (c === "\\") k += 1;
        else if (c === quote) quote = null;
        continue;
      }
      const top = stack[stack.length - 1];
      if (top === "t") {
        if (c === "\\") k += 1;
        else if (c === "`") stack.pop();
        else if (c === "$" && text[k + 1] === "{") {
          stack.push({ braces: 0 });
          k += 1;
        }
        continue;
      }
      if (c === "/" && text[k + 1] === "/") break;
      if (c === "/" && text[k + 1] === "*") {
        block = true;
        k += 1;
        continue;
      }
      if (c === '"' || c === "'") {
        quote = c;
        continue;
      }
      if (c === "`") {
        stack.push("t");
        continue;
      }
      if (top) {
        if (c === "{") top.braces += 1;
        else if (c === "}") {
          if (top.braces === 0) stack.pop();
          else top.braces -= 1;
        }
        continue;
      }
      if ("({[".includes(c)) depth += 1;
      else if (")}]".includes(c)) depth -= 1;
    }
    quote = null;
    const trimmed = text.trimEnd();
    const nextBlank = i + 1 >= lines.length || lines[i + 1].trim() === "";
    if (depth <= 0 && stack.length === 0 && !block && (/[;})]$/.test(trimmed) || nextBlank)) return i;
  }
  return -1;
}

/**
 * Blanks the top-level `export` statements of the page (components the page
 * declares for itself) and returns the declared component names. Blank lines
 * replace them so later line numbers in errors stay correct.
 */
function stripExports(lines, file, offset) {
  const out = [...lines];
  const names = new Set();
  for (let i = 0; i < out.length; i++) {
    const fence = FENCE.exec(out[i]);
    if (fence) {
      const end = findFenceEnd(out, i, fence[2], fence[1]);
      if (end === -1) break;
      i = end;
      continue;
    }
    if (!/^export\s/.test(out[i])) continue;
    const declared = /^export\s+(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/.exec(out[i]);
    if (!declared) {
      throw new MarkdownExportError(`${file}:${offset + i + 1}: only \`export const|let|var|function|class Name\` is supported in Markdown export.`);
    }
    const end = findExportEnd(out, i);
    if (end === -1) throw new MarkdownExportError(`${file}:${offset + i + 1}: export ${declared[1]} is never closed.`);
    names.add(declared[1]);
    for (let j = i; j <= end; j++) out[j] = "";
    i = end;
  }
  return { lines: out, names };
}

function renderSnippet(name, attrs, context, where) {
  if (context.stack.includes(name)) {
    throw new MarkdownExportError(`${where}: snippet import cycle: ${[...context.stack, name].join(" -> ")}.`);
  }
  let text;
  try {
    text = fs.readFileSync(path.join(context.contentDir, name), "utf-8");
  } catch {
    throw new MarkdownExportError(`${where}: snippet ${name} does not exist.`);
  }
  return ["", ...renderSource(substituteProps(text, attrs), name, context).lines, ""];
}

function renderSource(source, file, base) {
  const normalized = source.replace(/\r\n/g, "\n");
  const { data, body } = parseFrontmatter(normalized);
  const offset = normalized.slice(0, normalized.length - body.length).split("\n").length - 1;
  const imported = stripImports(body.split("\n"), file, offset);
  const stripped = stripExports(imported.lines, file, offset);
  const lines = renderLines(stripped.lines, {
    ...base,
    file,
    offset,
    steps: null,
    custom: stripped.names,
    snippets: imported.snippets,
    stack: [...base.stack, file],
  });
  return { data, lines };
}

/**
 * Returns the Markdown for one page. `file` names the page in error messages;
 * `pages` is the set of page ids (e.g. "concepts/pdas", "index") that exist,
 * so links are rewritten to `.md` only when their target page does.
 */
export function pageToMarkdown(source, file, pages, contentDir) {
  const { data, lines } = renderSource(source, file, { pages, contentDir, stack: [] });
  const header = [];
  if (data.title) header.push(`# ${data.title}`, "");
  if (data.description) header.push(`> ${data.description}`, "");
  return `${[...header, ...lines].join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
