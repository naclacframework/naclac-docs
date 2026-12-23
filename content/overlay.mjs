// OpenAPI Overlay documents (versions 1.0 and 1.1): an ordered list of
// `update`, `remove` and `copy` actions on a specification, each selecting
// nodes with a JSONPath expression. Only the JSONPath syntax listed in
// `parsePath` is understood; any other syntax throws instead of matching
// nothing.

import { isObject } from "./openapi.mjs";

class Cursor {
  constructor(text, where) {
    this.text = text;
    this.pos = 0;
    this.where = where;
  }

  fail(message) {
    throw new Error(`${this.where}: JSONPath "${this.text}" ${message} (at position ${this.pos}).`);
  }

  peek(count = 1) {
    return this.text.slice(this.pos, this.pos + count);
  }

  skipSpace() {
    while (this.pos < this.text.length && /\s/.test(this.text[this.pos])) this.pos += 1;
  }

  eat(token) {
    this.skipSpace();
    if (this.text.startsWith(token, this.pos)) {
      this.pos += token.length;
      return true;
    }
    return false;
  }

  expect(token) {
    if (!this.eat(token)) this.fail(`expected "${token}"`);
  }

  atEnd() {
    this.skipSpace();
    return this.pos >= this.text.length;
  }
}

function readQuoted(cursor) {
  const quote = cursor.text[cursor.pos];
  cursor.pos += 1;
  let value = "";
  while (cursor.pos < cursor.text.length && cursor.text[cursor.pos] !== quote) {
    if (cursor.text[cursor.pos] === "\\") {
      cursor.pos += 1;
      if (cursor.pos >= cursor.text.length) cursor.fail("ends inside a string");
    }
    value += cursor.text[cursor.pos];
    cursor.pos += 1;
  }
  if (cursor.text[cursor.pos] !== quote) cursor.fail("has an unterminated string");
  cursor.pos += 1;
  return value;
}

function readName(cursor) {
  const match = /^[A-Za-z_][\w-]*/.exec(cursor.text.slice(cursor.pos));
  if (!match) cursor.fail("expected a member name");
  cursor.pos += match[0].length;
  return match[0];
}

function readInteger(cursor) {
  const match = /^-?\d+/.exec(cursor.text.slice(cursor.pos));
  if (!match) return undefined;
  cursor.pos += match[0].length;
  return Number(match[0]);
}

function parseLiteral(cursor) {
  cursor.skipSpace();
  const ch = cursor.text[cursor.pos];
  if (ch === "'" || ch === '"') return { literal: readQuoted(cursor) };
  const rest = cursor.text.slice(cursor.pos);
  for (const [word, value] of [["true", true], ["false", false], ["null", null]]) {
    if (rest.startsWith(word) && !/\w/.test(rest[word.length] ?? "")) {
      cursor.pos += word.length;
      return { literal: value };
    }
  }
  const number = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(rest);
  if (number) {
    cursor.pos += number[0].length;
    return { literal: Number(number[0]) };
  }
  return undefined;
}

function parseOperand(cursor) {
  cursor.skipSpace();
  if (cursor.peek() === "@") {
    cursor.pos += 1;
    const segments = parseSegments(cursor, true);
    return { query: segments };
  }
  const literal = parseLiteral(cursor);
  if (literal === undefined) cursor.fail("has a filter operand it does not support");
  return literal;
}

function parseComparison(cursor) {
  cursor.skipSpace();
  if (cursor.eat("!")) return { not: parseComparison(cursor) };
  if (cursor.eat("(")) {
    const inner = parseOr(cursor);
    cursor.expect(")");
    return inner;
  }
  const left = parseOperand(cursor);
  cursor.skipSpace();
  for (const op of ["==", "!=", "<=", ">=", "<", ">"]) {
    if (cursor.eat(op)) return { op, left, right: parseOperand(cursor) };
  }
  if (left.literal !== undefined) cursor.fail("compares a literal with nothing");
  return { exists: left };
}

function parseAnd(cursor) {
  let left = parseComparison(cursor);
  while (cursor.eat("&&")) left = { and: [left, parseComparison(cursor)] };
  return left;
}

function parseOr(cursor) {
  let left = parseAnd(cursor);
  while (cursor.eat("||")) left = { or: [left, parseAnd(cursor)] };
  return left;
}

function parseBracket(cursor) {
  const selectors = [];
  do {
    cursor.skipSpace();
    const ch = cursor.text[cursor.pos];
    if (ch === "'" || ch === '"') selectors.push({ name: readQuoted(cursor) });
    else if (ch === "*") {
      cursor.pos += 1;
      selectors.push({ wildcard: true });
    } else if (ch === "?") {
      cursor.pos += 1;
      selectors.push({ filter: parseOr(cursor) });
    } else {
      const start = readInteger(cursor);
      cursor.skipSpace();
      if (cursor.peek() === ":") {
        cursor.pos += 1;
        const end = readInteger(cursor);
        cursor.skipSpace();
        let step = 1;
        if (cursor.peek() === ":") {
          cursor.pos += 1;
          step = readInteger(cursor) ?? 1;
        }
        if (step === 0) cursor.fail("has a slice with step 0");
        selectors.push({ slice: { start, end, step } });
      } else if (start !== undefined) selectors.push({ index: start });
      else cursor.fail("has a bracket selector it does not support");
    }
    cursor.skipSpace();
  } while (cursor.eat(","));
  cursor.expect("]");
  return selectors;
}

function parseSegments(cursor, relative) {
  const segments = [];
  for (;;) {
    if (cursor.text.startsWith("..", cursor.pos)) {
      cursor.pos += 2;
      if (cursor.peek() === "[") {
        cursor.pos += 1;
        segments.push({ descend: true, selectors: parseBracket(cursor) });
      } else if (cursor.peek() === "*") {
        cursor.pos += 1;
        segments.push({ descend: true, selectors: [{ wildcard: true }] });
      } else segments.push({ descend: true, selectors: [{ name: readName(cursor) }] });
    } else if (cursor.peek() === ".") {
      cursor.pos += 1;
      if (cursor.peek() === "*") {
        cursor.pos += 1;
        segments.push({ selectors: [{ wildcard: true }] });
      } else segments.push({ selectors: [{ name: readName(cursor) }] });
    } else if (cursor.peek() === "[") {
      cursor.pos += 1;
      segments.push({ selectors: parseBracket(cursor) });
    } else break;
  }
  if (!relative && !cursor.atEnd()) cursor.fail("has syntax it does not support");
  return segments;
}

/**
 * Parses a JSONPath expression into segments. Supported: `$`, `.name`, `.*`,
 * `..name`, `..*`, and `[...]` holding quoted names, `*`, indexes, slices and
 * `?` filters (comparisons, `&&`, `||`, `!`, existence tests).
 */
function parsePath(text, where) {
  const cursor = new Cursor(text, where);
  cursor.skipSpace();
  if (cursor.peek() !== "$") cursor.fail('must start with "$"');
  cursor.pos += 1;
  return parseSegments(cursor, false);
}

function children(node) {
  if (Array.isArray(node)) return node.map((value, key) => ({ value, parent: node, key }));
  if (isObject(node)) return Object.entries(node).map(([key, value]) => ({ value, parent: node, key }));
  return [];
}

function descendantsOf(entry) {
  const out = [entry];
  for (const child of children(entry.value)) out.push(...descendantsOf(child));
  return out;
}

function evalOperand(operand, current, root) {
  if ("literal" in operand) return [operand.literal];
  return runSegments(operand.query, [{ value: current, parent: undefined, key: undefined }], root).map((n) => n.value);
}

function compare(op, a, b) {
  switch (op) {
    case "==": return a === b;
    case "!=": return a !== b;
    case "<": return typeof a === typeof b && a < b;
    case "<=": return typeof a === typeof b && a <= b;
    case ">": return typeof a === typeof b && a > b;
    default: return typeof a === typeof b && a >= b;
  }
}

function test(expression, current, root) {
  if (expression.not) return !test(expression.not, current, root);
  if (expression.and) return expression.and.every((part) => test(part, current, root));
  if (expression.or) return expression.or.some((part) => test(part, current, root));
  if (expression.exists) return evalOperand(expression.exists, current, root).length > 0;
  const left = evalOperand(expression.left, current, root);
  const right = evalOperand(expression.right, current, root);
  if (left.length === 0 || right.length === 0) return expression.op === "!=" ? left.length !== right.length : false;
  return compare(expression.op, left[0], right[0]);
}

function applySelector(selector, entry, root) {
  const { value } = entry;
  if (selector.name !== undefined) {
    return isObject(value) && Object.hasOwn(value, selector.name)
      ? [{ value: value[selector.name], parent: value, key: selector.name }]
      : [];
  }
  if (selector.wildcard) return children(value);
  if (selector.index !== undefined) {
    if (!Array.isArray(value)) return [];
    const index = selector.index < 0 ? value.length + selector.index : selector.index;
    return index >= 0 && index < value.length ? [{ value: value[index], parent: value, key: index }] : [];
  }
  if (selector.slice) {
    if (!Array.isArray(value)) return [];
    const { step } = selector.slice;
    const normalise = (n, fallback) => (n === undefined ? fallback : n < 0 ? value.length + n : n);
    const out = [];
    if (step > 0) {
      const start = Math.max(0, normalise(selector.slice.start, 0));
      const end = Math.min(value.length, normalise(selector.slice.end, value.length));
      for (let i = start; i < end; i += step) out.push({ value: value[i], parent: value, key: i });
    } else {
      const start = Math.min(value.length - 1, normalise(selector.slice.start, value.length - 1));
      const end = Math.max(-1, normalise(selector.slice.end, -1));
      for (let i = start; i > end; i += step) out.push({ value: value[i], parent: value, key: i });
    }
    return out;
  }
  return children(value).filter((child) => test(selector.filter, child.value, root));
}

function runSegments(segments, start, root) {
  let nodes = start;
  for (const segment of segments) {
    const pool = segment.descend ? nodes.flatMap(descendantsOf) : nodes;
    nodes = pool.flatMap((entry) => segment.selectors.flatMap((selector) => applySelector(selector, entry, root)));
  }
  return nodes;
}

/** The nodes of `doc` that `path` selects, as `{ value, parent, key }` (the root has no parent). */
export function selectNodes(doc, path, where) {
  const segments = parsePath(path, where);
  return runSegments(segments, [{ value: doc, parent: undefined, key: undefined }], doc);
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function mergeInto(entry, value) {
  const { value: target, parent, key } = entry;
  if (Array.isArray(target)) {
    target.push(clone(value));
  } else if (isObject(target)) {
    if (!isObject(value)) throw new Error("cannot merge a non-object value into an object");
    for (const [name, item] of Object.entries(value)) {
      if (isObject(item) && isObject(target[name])) mergeInto({ value: target[name], parent: target, key: name }, item);
      else if (Array.isArray(item) && Array.isArray(target[name])) target[name].push(...clone(item));
      else target[name] = clone(item);
    }
  } else if (parent === undefined) {
    throw new Error("cannot replace the document root");
  } else {
    parent[key] = clone(value);
  }
}

/**
 * Applies the overlay documents in `overlays` (each `{ overlay, info, actions }`)
 * to `doc` in order and returns `doc`. Throws when an overlay is malformed, an
 * action selects nothing, or `copy` is used in an Overlay 1.0 document.
 */
export function applyOverlays(doc, overlays, where) {
  overlays.forEach((overlay, number) => {
    const label = `${where} overlay ${number + 1}`;
    if (!isObject(overlay) || typeof overlay.overlay !== "string" || !/^1\.[01](\.\d+)?$/.test(overlay.overlay)) {
      throw new Error(`${label}: "overlay" must be a version 1.0 or 1.1.`);
    }
    if (!isObject(overlay.info) || typeof overlay.info.title !== "string" || typeof overlay.info.version !== "string") {
      throw new Error(`${label}: needs an "info" with a "title" and a "version".`);
    }
    if (!Array.isArray(overlay.actions)) throw new Error(`${label}: needs an "actions" list.`);
    const allowsCopy = overlay.overlay.startsWith("1.1");

    overlay.actions.forEach((action, index) => {
      const at = `${label} action ${index + 1}`;
      if (!isObject(action) || typeof action.target !== "string") throw new Error(`${at}: needs a "target" JSONPath.`);
      const modifiers = ["update", "remove", "copy"].filter((key) => action[key] !== undefined);
      if (modifiers.length !== 1) throw new Error(`${at}: needs exactly one of "update", "remove" or "copy".`);
      if (modifiers[0] === "copy" && !allowsCopy) throw new Error(`${at}: "copy" needs an Overlay 1.1 document.`);
      const targets = selectNodes(doc, action.target, at);
      if (targets.length === 0) throw new Error(`${at}: the target "${action.target}" selects nothing.`);

      if (modifiers[0] === "remove") {
        if (action.remove !== true) throw new Error(`${at}: "remove" must be true.`);
        const byParent = new Map();
        for (const entry of targets) {
          if (entry.parent === undefined) throw new Error(`${at}: cannot remove the document root.`);
          if (!byParent.has(entry.parent)) byParent.set(entry.parent, []);
          byParent.get(entry.parent).push(entry.key);
        }
        for (const [parent, keys] of byParent) {
          if (Array.isArray(parent)) [...keys].sort((a, b) => b - a).forEach((key) => parent.splice(key, 1));
          else keys.forEach((key) => delete parent[key]);
        }
        return;
      }

      let value = action.update;
      if (modifiers[0] === "copy") {
        if (typeof action.copy !== "string") throw new Error(`${at}: "copy" must be a JSONPath.`);
        const sources = selectNodes(doc, action.copy, at);
        if (sources.length !== 1) throw new Error(`${at}: "copy" path "${action.copy}" must select exactly one node, found ${sources.length}.`);
        value = sources[0].value;
      }
      for (const entry of targets) {
        try {
          mergeInto(entry, value);
        } catch (error) {
          throw new Error(`${at}: ${error.message}.`);
        }
      }
    });
  });
  return doc;
}
