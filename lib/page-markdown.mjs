// Converts one MDX docs page into plain Markdown for the "Copy page", "View
// as Markdown" and "Open in <AI>" actions. Documentation components are
// rewritten as Markdown conventions an LLM can read; anything this converter
// does not understand fails with the page and line instead of being dropped.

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
 * Returns the Markdown for one page. `file` names the page in error messages;
 * `pages` is the set of page ids (e.g. "concepts/pdas", "index") that exist,
 * so links are rewritten to `.md` only when their target page does.
 */
export function pageToMarkdown(source, file, pages) {
  const normalized = source.replace(/\r\n/g, "\n");
  const { data, body } = parseFrontmatter(normalized);
  const frontmatterLines = normalized.slice(0, normalized.length - body.length).split("\n").length - 1;
  const lines = renderLines(body.split("\n"), { file, pages, offset: frontmatterLines, steps: null });
  const header = [];
  if (data.title) header.push(`# ${data.title}`, "");
  if (data.description) header.push(`> ${data.description}`, "");
  return `${[...header, ...lines].join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
