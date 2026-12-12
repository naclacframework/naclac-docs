// Rehype plugin that splits a page into heading-delimited text sections for the
// search index. Must run after rehype-slug: section anchors are the heading ids
// that plugin assigns, so they equal the anchors in the rendered page.

export type SearchSection = {
  heading: string | null;
  anchor: string | null;
  text: string;
};

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  attributes?: Array<{ type: string; name?: string; value?: unknown }>;
  children?: HastNode[];
};

const INDEXED_HEADINGS = new Set(["h2", "h3", "h4"]);
const TEXT_ATTRIBUTES = new Set(["title", "description"]);
const BLOCK_ELEMENTS = new Set([
  "p", "li", "ul", "ol", "div", "pre", "table", "thead", "tbody", "tr", "td", "th",
  "blockquote", "section", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
]);

function plainText(node: HastNode): string {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(plainText).join("");
}

/**
 * Appends one SearchSection per indexed heading (plus a leading section for
 * the text before the first heading) to `options.sink`. String `title` and
 * `description` attributes of JSX components (Card, Tab, Step, ...) count as
 * text of the enclosing section.
 */
export default function rehypeSearchSections(options: { sink: SearchSection[] }) {
  return (tree: HastNode) => {
    const sections: SearchSection[] = [{ heading: null, anchor: null, text: "" }];
    let current = sections[0];

    const visit = (node: HastNode) => {
      if (node.type === "text") {
        current.text += node.value ?? "";
        return;
      }
      if (
        node.type === "element" &&
        node.tagName !== undefined &&
        INDEXED_HEADINGS.has(node.tagName) &&
        typeof node.properties?.id === "string"
      ) {
        current = { heading: plainText(node).trim(), anchor: node.properties.id, text: "" };
        sections.push(current);
        return;
      }
      if (node.type === "element" || node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
        const block = node.type !== "element" || BLOCK_ELEMENTS.has(node.tagName ?? "");
        if (block) current.text += " ";
        for (const attribute of node.attributes ?? []) {
          if (
            attribute.type === "mdxJsxAttribute" &&
            TEXT_ATTRIBUTES.has(attribute.name ?? "") &&
            typeof attribute.value === "string"
          ) {
            current.text += ` ${attribute.value} `;
          }
        }
        node.children?.forEach(visit);
        if (block) current.text += " ";
        return;
      }
      if (node.type === "root") node.children?.forEach(visit);
    };

    visit(tree);
    for (const section of sections) {
      section.text = section.text.replace(/\s+/g, " ").trim();
      options.sink.push(section);
    }
  };
}
