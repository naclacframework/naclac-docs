// Reduces any docs.json `navigation` layout to tabs of groups of page ids, the
// only shape the sidebar and tab bar render. Shared by the renderer and the CLI
// so both agree on which pages exist.

const SWITCHERS = [
  ["languages", "language"],
  ["versions", "version"],
  ["products", "product"],
];
const SECTIONS = [
  ["tabs", "tab"],
  ["dropdowns", "dropdown"],
  ["anchors", "anchor"],
  ["menu", "item"],
];

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function expandGroup(group, where) {
  if (typeof group.group !== "string") throw new Error(`${where}: a group needs a "group" name.`);
  if (!Array.isArray(group.pages)) throw new Error(`${where}: group "${group.group}" needs a "pages" list.`);
  const direct = group.pages.filter((page) => typeof page === "string");
  const nested = group.pages.filter(isObject);
  const result = direct.length > 0 ? [{ group: group.group, pages: direct }] : [];
  for (const child of nested) {
    if (child.group === undefined) {
      throw new Error(`${where}: group "${group.group}" has a pages entry that is neither a page nor a group.`);
    }
    result.push(...expandGroup(child, where));
  }
  return result;
}

function groupsOf(entry, fallbackName, notes, where) {
  if (Array.isArray(entry.groups)) return entry.groups.flatMap((group) => expandGroup(group, where));
  if (Array.isArray(entry.pages)) {
    return expandGroup({ group: fallbackName, pages: entry.pages }, where);
  }
  const inner = tabsOf(entry, fallbackName, notes, where);
  return inner.flatMap((tab) => tab.groups);
}

function tabsOf(node, defaultName, notes, where) {
  for (const [key, labelKey] of SWITCHERS) {
    if (!Array.isArray(node[key])) continue;
    const chosen = node[key].find((entry) => entry.default === true) ?? node[key][0];
    if (!isObject(chosen)) throw new Error(`${where}: ${key} needs at least one entry.`);
    if (chosen.$ref !== undefined) {
      throw new Error(`${where}.${key}: "$ref" entries are not supported; inline the navigation in docs.json.`);
    }
    const ignored = node[key]
      .filter((entry) => entry !== chosen)
      .map((entry) => entry[labelKey] ?? entry.$ref ?? "(unnamed)");
    if (ignored.length > 0) {
      notes.push(`${where}.${key}: showing "${chosen[labelKey]}"; not shown: ${ignored.join(", ")}.`);
    }
    return tabsOf(chosen, defaultName, notes, `${where}.${key}[${chosen[labelKey]}]`);
  }

  for (const [key, labelKey] of SECTIONS) {
    if (!Array.isArray(node[key])) continue;
    const tabs = [];
    for (const entry of node[key]) {
      if (!isObject(entry) || typeof entry[labelKey] !== "string") {
        throw new Error(`${where}.${key}: every entry needs a "${labelKey}" name.`);
      }
      const hasContent = ["groups", "pages", ...SWITCHERS.map(([k]) => k), ...SECTIONS.map(([k]) => k)].some((k) =>
        Array.isArray(entry[k])
      );
      if (!hasContent) continue;
      const groups = groupsOf(entry, entry[labelKey], notes, `${where}.${key}[${entry[labelKey]}]`);
      if (groups.length > 0) tabs.push({ tab: entry[labelKey], groups });
    }
    return tabs;
  }

  const groups = groupsOf(node, defaultName, notes, where);
  return groups.length > 0 ? [{ tab: defaultName, groups }] : [];
}

/**
 * Returns the tabs to render and notes describing parts of the navigation
 * that are not shown (other languages, versions or products). Throws when
 * the navigation is malformed or lists no pages.
 */
export function normalizeNavigation(navigation, siteName) {
  if (!isObject(navigation)) throw new Error('docs.json needs a "navigation" object.');
  const notes = [];
  const tabs = tabsOf(navigation, siteName, notes, "navigation");
  if (tabs.length === 0) throw new Error("docs.json navigation lists no pages.");
  return { tabs, notes };
}
