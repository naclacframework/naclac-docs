// Parses the text after the language on a fenced code block's opening line
// (```rust src/lib.rs lines highlight={1-3}) into CodeBlock props.

export type FenceMeta = {
  filename?: string;
  icon?: string;
  lines?: boolean;
  wrap?: boolean;
  expandable?: boolean;
  highlight?: string;
  focus?: string;
};

const FLAGS = ["lines", "wrap", "expandable"] as const;

function lineList(spec: string, source: string): string {
  const numbers: number[] = [];
  for (const part of spec.split(",").map((p) => p.trim()).filter(Boolean)) {
    const range = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!range) {
      throw new Error(
        `Naclac Error: code block option "${source}" has an invalid line range "${part}". Use e.g. {1,3-5}.`
      );
    }
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : start;
    for (let n = start; n <= end; n++) numbers.push(n);
  }
  return `[${numbers.join(",")}]`;
}

/**
 * Splits fence meta into the code block's title and its options. Recognised
 * options are removed from the title; any other `key=value` or `{...}`
 * token is rejected rather than shown as part of the title.
 */
export function parseFenceMeta(meta: string | undefined): FenceMeta {
  const result: FenceMeta = {};
  if (!meta) return result;

  let rest = meta;
  const take = (pattern: RegExp, apply: (m: RegExpExecArray) => void) => {
    const m = pattern.exec(rest);
    if (m) {
      apply(m);
      rest = rest.slice(0, m.index) + rest.slice(m.index + m[0].length);
    }
  };

  take(/(?:^|\s)icon=["']([^"']+)["']/, (m) => (result.icon = m[1]));
  take(/(?:^|\s)highlight=\{([^}]*)\}/, (m) => (result.highlight = lineList(m[1], m[0].trim())));
  take(/(?:^|\s)focus=\{([^}]*)\}/, (m) => (result.focus = lineList(m[1], m[0].trim())));
  take(/(?:^|\s)\{([\d,\s-]+)\}/, (m) => (result.highlight = lineList(m[1], m[0].trim())));
  for (const flag of FLAGS) {
    take(new RegExp(`(?:^|\\s)${flag}(?=\\s|$)`), () => (result[flag] = true));
  }

  const unknown = /(?:^|\s)(\w+=\S+|\{[^}]*\})/.exec(rest);
  if (unknown) {
    throw new Error(
      `Naclac Error: code block option "${unknown[1]}" is not supported. Supported: icon, highlight, focus, lines, wrap, expandable.`
    );
  }

  const title = rest.trim().replace(/\s+/g, " ");
  if (title) result.filename = title;
  return result;
}
