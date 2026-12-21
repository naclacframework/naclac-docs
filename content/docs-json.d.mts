export type DocsJsonConfig = Record<string, unknown>;

export function loadDocsJson(contentDir: string): DocsJsonConfig;
export function generatedPages(config: DocsJsonConfig): Map<string, { source: string; hidden?: boolean }>;
export function applyVariables(source: string, variables: unknown): string;
export function checkSettings(config: DocsJsonConfig): { warnings: string[]; errors: string[] };
