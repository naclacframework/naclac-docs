// Rehype plugin that exposes a fenced code block's meta string (the text after
// the language on the opening fence) to the MDX component layer.

type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  data?: { meta?: string | null };
  children?: HastNode[];
};

function walk(node: HastNode) {
  if (node.type === "element" && node.tagName === "code") {
    const meta = node.data?.meta;
    if (typeof meta === "string" && meta.trim() !== "") {
      node.properties = { ...node.properties, meta: meta.trim() };
    }
  }
  node.children?.forEach(walk);
}

/**
 * Copies the fence meta of every `<code>` element into a `meta` property so it
 * reaches the component rendered for that block as `props.meta`. Elements whose
 * fence has no meta are left untouched.
 */
export default function rehypeCodeMeta() {
  return (tree: HastNode) => walk(tree);
}
