// Reduces any docs.json `navigation` layout to variants (languages, versions
// or products, or one unnamed variant) of tabs of groups of page ids, the only
// shape the sidebar and tab bar render. Shared by the renderer and the CLI so
// both agree on which pages exist.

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

const GROUP_KEYS = ["group", "pages", "icon", "tag", "root", "expanded"];
const GROUP_WARNED = [
  ["directory", "directory listings for groups are not generated"],
  ["iconType", "the icon style is not applied"],
  ["boost", "the search ranking boost is not applied"],
];

/**
 * One group as `{ group, icon?, tag?, root?, expanded?, items, pages }`.
 * `items` keeps the authored order of page ids and nested groups; `pages` is
 * every page id of the group and its descendants, depth first, the root page
 * first. Throws on a malformed group or one that uses a setting that cannot
 * be ignored safely.
 */
function expandGroup(group, notes, where) {
  if (!isObject(group)) throw new Error(`${where}: a group must be an object.`);
  if (typeof group.group !== "string") throw new Error(`${where}: a group needs a "group" name.`);
  const here = `${where}: group "${group.group}"`;
  if (!Array.isArray(group.pages)) throw new Error(`${here} needs a "pages" list.`);
  for (const key of Object.keys(group)) {
    if (GROUP_KEYS.includes(key)) continue;
    const warned = GROUP_WARNED.find(([name]) => name === key);
    if (!warned) throw new Error(`${here} has the setting "${key}", which is not supported.`);
    notes.push(`${here} sets "${key}": ${warned[1]}.`);
  }
  for (const key of ["icon", "tag", "root"]) {
    if (group[key] !== undefined && (typeof group[key] !== "string" || group[key] === "")) {
      throw new Error(`${here}: "${key}" must be a non-empty string.`);
    }
  }
  if (group.expanded !== undefined && typeof group.expanded !== "boolean") {
    throw new Error(`${here}: "expanded" must be true or false.`);
  }

  const items = group.pages.map((entry) => {
    if (typeof entry === "string") {
      if (entry === group.root) throw new Error(`${here} lists "${entry}" as both its root and one of its pages.`);
      return entry;
    }
    if (!isObject(entry) || entry.group === undefined) {
      throw new Error(`${here} has a pages entry that is neither a page nor a group.`);
    }
    return expandGroup(entry, notes, where);
  });
  const pages = [...(group.root === undefined ? [] : [group.root]), ...items.flatMap((item) => (typeof item === "string" ? [item] : item.pages))];
  return { group: group.group, icon: group.icon, tag: group.tag, root: group.root, expanded: group.expanded, items, pages };
}

function groupsOf(entry, fallbackName, notes, where) {
  if (Array.isArray(entry.groups)) return entry.groups.map((group) => expandGroup(group, notes, where));
  if (Array.isArray(entry.pages)) {
    return [expandGroup({ group: fallbackName, pages: entry.pages }, notes, where)];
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
      throw new Error(`${where}.${key}: unresolved "$ref".`);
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
 * Returns `{ kind, variants, defaultIndex, tabs, notes }`. `kind` is
 * "languages", "versions", "products" or null; `variants` lists each choice
 * as `{ label, tabs }` (one variant labelled with the site name when there is
 * no switcher); `tabs` are the tabs of the default variant. Throws when the navigation is malformed or a variant lists no
 * pages.
 */
export function normalizeNavigation(navigation, siteName) {
  if (!isObject(navigation)) throw new Error('docs.json needs a "navigation" object.');
  const notes = [];

  const switcher = SWITCHERS.find(([key]) => Array.isArray(navigation[key]));
  if (!switcher) {
    const tabs = tabsOf(navigation, siteName, notes, "navigation");
    if (tabs.length === 0) throw new Error("docs.json navigation lists no pages.");
    return { kind: null, variants: [{ label: siteName, tabs }], defaultIndex: 0, tabs, notes };
  }

  const [key, labelKey] = switcher;
  if (navigation[key].length === 0) throw new Error(`navigation.${key} needs at least one entry.`);
  const variants = navigation[key].map((raw, index) => {
    const where = `navigation.${key}[${index}]`;
    if (!isObject(raw)) throw new Error(`${where}: must be an object.`);
    const entry = raw;
    const label = entry[labelKey];
    if (typeof label !== "string") throw new Error(`${where}: needs a "${labelKey}" name.`);
    const tabs = tabsOf(entry, label, notes, `navigation.${key}[${label}]`);
    if (tabs.length === 0) throw new Error(`navigation.${key}[${label}] lists no pages.`);
    return { label, tabs, isDefault: entry.default === true };
  });
  const labels = variants.map((variant) => variant.label);
  const repeated = labels.find((label, index) => labels.indexOf(label) !== index);
  if (repeated !== undefined) throw new Error(`navigation.${key}: "${repeated}" is listed twice.`);

  const defaults = variants.filter((variant) => variant.isDefault);
  if (defaults.length > 1) throw new Error(`navigation.${key}: only one entry can have "default": true.`);
  const defaultIndex = defaults.length === 1 ? variants.indexOf(defaults[0]) : 0;

  return {
    kind: key,
    variants: variants.map(({ label, tabs }) => ({ label, tabs })),
    defaultIndex,
    tabs: variants[defaultIndex].tabs,
    notes,
  };
}
