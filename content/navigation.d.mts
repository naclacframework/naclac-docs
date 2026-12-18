export type NormalizedGroup = { group: string; pages: string[] };
export type NormalizedTab = { tab: string; groups: NormalizedGroup[] };

export function normalizeNavigation(
  navigation: unknown,
  siteName: string
): { tabs: NormalizedTab[]; notes: string[] };
