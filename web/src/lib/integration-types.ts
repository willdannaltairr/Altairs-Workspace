export type Provider = "github" | "chess" | "lichess" | "duolingo";
export const PROVIDERS: Provider[] = ["github", "chess", "lichess", "duolingo"];

export type IntegrationStatus = Record<Provider, { username: string | null; hasToken: boolean }>;
export type IntegrationStat = { provider: Provider; headline: string; detail: string; ok: boolean };
