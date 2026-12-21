// Converts one MDX docs page into plain Markdown for the "Copy page", "View
// as Markdown" and "Open in <AI>" actions. Documentation components are
// rewritten as Markdown conventions an LLM can read; anything this converter
// does not understand fails with the page and line instead of being dropped.

import fs from "node:fs";
import path from "node:path";
import { applyVariables } from "../content/docs-json.mjs";

const CALLOUTS = new Map([
  ["Note", "NOTE"],
  ["Info", "NOTE"],
  ["Tip", "TIP"],
  ["Check", "TIP"],
  ["Warning", "WARNING"],
  ["Danger", "CAUTION"],
]);
const PASS_THROUGH = new Set([
  "Columns",
  "CardGroup",
  "CodeGroup",
  "Tabs",
  "AccordionGroup",
  "Steps",
  "Panel",
  "RequestExample",
  "ResponseExample",
  "ApiResponses",
  "Tree",
  "FileTree",
  "Badge",
  "Tooltip",
  "Column",
  "Color",
]);
const KNOWN = new Set([
  ...CALLOUTS.keys(),
  ...PASS_THROUGH,
  "Step",
  "Tab",
  "Card",
  "Tile",
  "Frame",
  "Accordion",
  "Expandable",
  "Update",
  "ParamField",
  "ResponseField",
  "Visibility",
  "Icon",
  "ApiEndpoint",
  "ApiSection",
  "ApiResponseItem",
  "Tree.Folder",
  "Tree.File",
  "Prompt",
  "Table",
  "Color.Row",
  "Color.Item",
]);

const SINGLE_LINE = /^\s*<([A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)?)((?:\s(?:"[^"]*"|'[^']*'|{(?:[^{}"']|"[^"]*"|'[^']*'|{[^{}]*})*}|[^>"'{])*?)?)>(.+)<\/\1>\s*$/;
const INLINE_ONLY = new Set(["Badge", "Tooltip", "Icon"]);

const FENCE = /^(\s*)(`{3,}|~{3,})(.*)$/;
const TAG = /^\s*<(\/)?([A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)?)((?:\s(?:"[^"]*"|'[^']*'|{(?:[^{}"']|"[^"]*"|'[^']*'|{[^{}]*})*}|[^>"'{])*?)?)(\/)?>\s*$/;
const TAG_START = /^\s*<[A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)?(?:\s|$)/;
const MAX_TAG_LINES = 40;

export class MarkdownExportError extends Error {}

function parseFrontmatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { data: {}, body: source };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;
    let value = pair[2].trim();
    if (/^"(?:[^"\\]|\\.)*"$/.test(value)) value = JSON.parse(value);
    else if (/^'.*'$/.test(value)) value = value.slice(1, -1);
    data[pair[1]] = value;
  }
  return { data, body: source.slice(match[0].length) };
}

function parseAttributes(text) {
  const attributes = {};
  const valued = /([A-Za-z][\w-]*)=(?:"([^"]*)"|'([^']*)'|\{("(?:[^"\\]|\\.)*"|[^}]*)\})/g;
  for (const m of text.matchAll(valued)) {
    let value = m[2] ?? m[3] ?? m[4];
    if (m[4] !== undefined && m[4].startsWith('"')) value = JSON.parse(m[4]);
    attributes[m[1]] = value;
  }
  for (const m of text.replace(valued, " ").matchAll(/(?:^|\s)([A-Za-z][\w-]*)(?=\s|$)/g)) {
    attributes[m[1]] = true;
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
 * Blanks the import lines of the page. Returns the `.mdx` snippets imported by
 * default import, keyed by local name (value: path relative to the content
 * root), and the names of the components imported from `.jsx` files.
 */
function stripImports(lines, file, offset) {
  const out = [...lines];
  const snippets = new Map();
  const components = new Set();
  let fence = null;
  for (let i = 0; i < out.length; i++) {
    const marker = FENCE.exec(out[i]);
    if (marker) {
      if (fence === null) fence = { char: marker[2][0], length: marker[2].length };
      else if (marker[2][0] === fence.char && marker[2].length >= fence.length && marker[3].trim() === "") fence = null;
      continue;
    }
    if (fence !== null || !/^import\b/.test(out[i])) continue;
    const where = `${file}:${offset + i + 1}`;
    const text = out[i].trimEnd();
    const named = /^import\s*\{([^}]*)\}\s*from\s*(["'])(.+?)\2\s*;?\s*$/.exec(text);
    const match = named ? null : /^import\s+([A-Za-z_$][\w$]*)\s+from\s+(["'])(.+?)\2\s*;?\s*$/.exec(text);
    if (!named && !match) {
      throw new MarkdownExportError(
        `${where}: unsupported import. Use a single line: import Name from "/snippets/file.mdx" or import { Name } from "/snippets/file.jsx".`
      );
    }
    const target = (named ?? match)[3];
    const resolved = target.startsWith("/")
      ? path.posix.normalize(target.slice(1))
      : path.posix.normalize(path.posix.join(path.posix.dirname(file), target));
    if (resolved.startsWith("..")) {
      throw new MarkdownExportError(`${where}: "${target}" points outside the docs folder.`);
    }
    if (named) {
      if (!target.endsWith(".jsx") && !target.endsWith(".mdx")) {
        throw new MarkdownExportError(`${where}: "${target}" cannot be imported by name; only .jsx and .mdx snippets can.`);
      }
      const names = named[1].split(",").map((name) => name.trim()).filter(Boolean);
      if (names.length === 0 || names.some((name) => !/^[A-Za-z_$][\w$]*$/.test(name))) {
        throw new MarkdownExportError(`${where}: import plain names only; "as" renames are not supported.`);
      }
      for (const name of names) components.add(name);
    } else {
      if (!target.endsWith(".mdx")) {
        throw new MarkdownExportError(`${where}: "${target}" cannot be default-imported; only .mdx snippets can.`);
      }
      snippets.set(match[1], resolved);
    }
    out[i] = "";
  }
  return { lines: out, snippets, components };
}

function substituteProps(text, attrs) {
  if (Object.keys(attrs).length === 0) return text;
  let fence = null;
  return text
    .split("\n")
    .map((line) => {
      const marker = FENCE.exec(line);
      if (marker) {
        if (fence === null) fence = { char: marker[2][0], length: marker[2].length };
        else if (marker[2][0] === fence.char && marker[2].length >= fence.length && marker[3].trim() === "") fence = null;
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

function inlineComponents(line) {
  return line
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/<Icon\b[^>]*\/>/g, "")
            .replace(/<(Badge|Tooltip)\b[^>]*>(.*?)<\/\1>/g, "$2")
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

const TABLE_CELL = /^<Table\.(HeaderCell|RowHeader|Cell)(?:\s[^>]*)?>(.*)<\/Table\.\1>$/;

/**
 * Converts the lines inside a `<Table>` built from Table.Header / Table.Body /
 * Table.Row / cell parts into a Markdown table. Every cell must be on one line.
 */
function tablePartsToMarkdown(inner, location, lineNumber) {
  const rows = [];
  let current = null;
  let headerRows = 0;
  let inHeader = false;
  for (const raw of inner) {
    const line = raw.trim();
    if (line === "") continue;
    if (line === "<Table.Header>") inHeader = true;
    else if (line === "</Table.Header>") inHeader = false;
    else if (line === "<Table.Body>" || line === "</Table.Body>") continue;
    else if (line === "<Table.Row>") current = [];
    else if (line === "</Table.Row>") {
      if (current === null) throw new MarkdownExportError(`${location(lineNumber)}: </Table.Row> without <Table.Row>.`);
      rows.push(current);
      if (inHeader) headerRows += 1;
      current = null;
    } else {
      const cell = TABLE_CELL.exec(line);
      if (!cell || current === null) {
        throw new MarkdownExportError(
          `${location(lineNumber)}: <Table> parts must be Table.Header, Table.Body, Table.Row and one-line cells; found "${line}".`
        );
      }
      current.push(cell[2].replace(/\|/g, "\\|"));
    }
  }
  if (headerRows !== 1) {
    throw new MarkdownExportError(`${location(lineNumber)}: <Table> needs exactly one row inside <Table.Header>.`);
  }
  const toLine = (cells) => `| ${cells.join(" | ")} |`;
  return [toLine(rows[0]), toLine(rows[0].map(() => "---")), ...rows.slice(1).map(toLine)];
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
  if (name === "Accordion" || name === "Expandable") {
    return ["", `**${attrs.title ?? ""}**`, "", ...renderLines(dedent(inner), context), ""];
  }
  if (name === "Tile") {
    const label = attrs.href ? `[${attrs.title ?? ""}](${pageLinkToMarkdown(attrs.href, context.pages)})` : (attrs.title ?? "");
    return ["", ...quote([`[card] ${label}`, "", ...renderLines(dedent(inner), context)]), ""];
  }
  if (name === "Update") {
    if (!attrs.label) throw new MarkdownExportError(`${location(lineNumber)}: <Update> needs a label.`);
    const tags = typeof attrs.tags === "string" ? [...attrs.tags.matchAll(/["']([^"']+)["']/g)].map((m) => m[1]) : [];
    const meta = [attrs.description, tags.length ? `Tags: ${tags.join(", ")}` : null].filter(Boolean);
    return ["", `## ${attrs.label}`, "", ...meta.flatMap((m) => [m, ""]), ...renderLines(dedent(inner), context), ""];
  }
  if (name === "Frame") {
    return ["", ...renderLines(dedent(inner), context), ...(attrs.caption ? ["", `*${attrs.caption}*`] : []), ""];
  }
  if (name === "ParamField" || name === "ResponseField") {
    const field = attrs.path ?? attrs.query ?? attrs.body ?? attrs.header ?? attrs.name;
    if (!field) throw new MarkdownExportError(`${location(lineNumber)}: <${name}> needs a name.`);
    const flags = [attrs.type, "required" in attrs ? "required" : null].filter(Boolean).join(", ");
    return ["", `**${field}**${flags ? ` (${flags})` : ""}`, "", ...renderLines(dedent(inner), context), ""];
  }
  if (name === "ApiEndpoint") {
    if (!attrs.method || !attrs.path) throw new MarkdownExportError(`${location(lineNumber)}: <ApiEndpoint> needs a method and a path.`);
    return ["", `**${attrs.method}** \`${attrs.server ?? attrs.baseUrl ?? ""}${attrs.path}\`${"deprecated" in attrs ? " (deprecated)" : ""}`, ""];
  }
  if (name === "ApiResponseItem") {
    if (!attrs.status) throw new MarkdownExportError(`${location(lineNumber)}: <ApiResponseItem> needs a status.`);
    const label = attrs.mediaType ? `${attrs.status} (${attrs.mediaType})` : attrs.status;
    return ["", `**Response ${label}**`, "", ...renderLines(dedent(inner), context), ""];
  }
  if (name === "ApiSection") {
    if (!attrs.title) throw new MarkdownExportError(`${location(lineNumber)}: <ApiSection> needs a title.`);
    return ["", `### ${attrs.title}`, "", ...renderLines(dedent(inner), context), ""];
  }
  if (name === "Visibility") {
    if (attrs.for === "agents") return renderLines(dedent(inner), context);
    if (attrs.for === "humans") return [];
    throw new MarkdownExportError(`${location(lineNumber)}: <Visibility> needs for="humans" or for="agents".`);
  }
  if (name === "Table") {
    if (!inner.some((line) => line.includes("<Table."))) return ["", ...renderLines(dedent(inner), context), ""];
    return ["", ...tablePartsToMarkdown(inner, location, lineNumber), ""];
  }
  if (name === "Icon") return [];
  if (name === "Tree.Folder") {
    return [`- **${attrs.name ?? ""}/**`, ...renderLines(dedent(inner), context).map((l) => (l === "" ? l : `  ${l}`))];
  }
  if (name === "Tree.File") return [`- ${attrs.name ?? ""}`];
  if (name === "Prompt") {
    return ["", ...quote([`[prompt] ${attrs.description ?? ""}`, "", ...renderLines(dedent(inner), context)]), ""];
  }
  if (name === "Color.Row") return ["", ...(attrs.title ? [`**${attrs.title}**`, ""] : []), ...renderLines(dedent(inner), context), ""];
  if (name === "Color.Item") return [`- ${attrs.name ?? ""}${attrs.name ? ": " : ""}${attrs.value ?? ""}`];
  throw new MarkdownExportError(`${location(lineNumber)}: <${name}> is not supported in Markdown export.`);
}

/**
 * Number of lines after `start` that finish the component tag opened on line
 * `start`, or 0 when that line does not open a tag that continues. Attributes
 * never span a blank line.
 */
function tagContinuation(lines, start) {
  let joined = lines[start].trim();
  for (let k = 1; k <= MAX_TAG_LINES; k++) {
    const next = lines[start + k];
    if (next === undefined || next.trim() === "") return 0;
    joined = `${joined} ${next.trim()}`;
    if (TAG.test(joined)) return k;
  }
  return 0;
}

function renderLines(lines, context) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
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

    if (TAG_START.test(line) && !TAG.test(line) && !SINGLE_LINE.test(line)) {
      const extra = tagContinuation(lines, i);
      if (extra > 0) {
        lines[i] = lines
          .slice(i, i + extra + 1)
          .map((l) => l.trim())
          .join(" ");
        lines.fill("", i + 1, i + extra + 1);
        line = lines[i];
      }
    }

    const single = SINGLE_LINE.exec(line);
    if (single && KNOWN.has(single[1]) && !INLINE_ONLY.has(single[1])) {
      lines.splice(i, 1, `<${single[1]}${single[2]}>`, single[3], `</${single[1]}>`);
      i -= 1;
      continue;
    }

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
            `${location(i)}: <${name}> is a custom component (declared by this page or imported from a .jsx file) and has children; only self-closing custom components are supported in Markdown export.`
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

    out.push(inlineComponents(rewriteLinks(line, context.pages)));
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
  const normalized = applyVariables(source, base.variables).replace(/\r\n/g, "\n");
  const { data, body } = parseFrontmatter(normalized);
  const offset = normalized.slice(0, normalized.length - body.length).split("\n").length - 1;
  const imported = stripImports(body.split("\n"), file, offset);
  const stripped = stripExports(imported.lines, file, offset);
  const lines = renderLines(stripped.lines, {
    ...base,
    file,
    offset,
    steps: null,
    custom: new Set([...stripped.names, ...imported.components]),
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
export function pageToMarkdown(source, file, pages, contentDir, variables) {
  const { data, lines } = renderSource(source, file, { pages, contentDir, variables, stack: [] });
  const header = [];
  if (data.title) header.push(`# ${data.title}`, "");
  if (data.description) {
    header.push(...data.description.split("\n").map((line) => (line === "" ? ">" : `> ${line}`)), "");
  }
  return `${[...header, ...lines].join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
