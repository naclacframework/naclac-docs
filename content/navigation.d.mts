export type NormalizedGroup = {
  group: string;
  icon?: string;
  tag?: string;
  root?: string;
  expanded?: boolean;
  items: Array<string | NormalizedGroup>;
  pages: string[];
};
export type NormalizedTab = { tab: string; groups: NormalizedGroup[] };
export type NormalizedVariant = { label: string; tabs: NormalizedTab[] };
export type NavigationKind = "languages" | "versions" | "products";

export function normalizeNavigation(
  navigation: unknown,
  siteName: string
): {
  kind: NavigationKind | null;
  variants: NormalizedVariant[];
  defaultIndex: number;
  tabs: NormalizedTab[];
  notes: string[];
};
