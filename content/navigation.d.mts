export type NormalizedGroup = { group: string; pages: string[] };
export type NormalizedTab = { tab: string; groups: NormalizedGroup[] };
export type NormalizedVariant = { label: string; tabs: NormalizedTab[] };
export type NavigationKind = "languages" | "versions" | "products";

export function normalizeNavigation(
  navigation: unknown,
  siteName: string,
  readRef?: (path: string, where: string) => unknown
): {
  kind: NavigationKind | null;
  variants: NormalizedVariant[];
  defaultIndex: number;
  tabs: NormalizedTab[];
  notes: string[];
};
