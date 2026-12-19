export type DocsJsonConfig = Record<string, unknown>;

export function loadDocsJson(contentDir: string): DocsJsonConfig;
export function applyVariables(source: string, variables: unknown): string;
export function checkSettings(config: DocsJsonConfig): { warnings: string[]; errors: string[] };
