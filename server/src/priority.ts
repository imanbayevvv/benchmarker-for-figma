// Which products matter more in benchmarking: tier list by topic from the settings (server/config.json).
// The model picks the topic from the task text (or null — then no priority, only similarity).
// Names are compared as a whole: “Revolut” and “Revolut Business” are different products.

import type { PriorityTier } from "@benchmarker/shared";
import { tiers, type TierDomain } from "./config";

export type PriorityDomain = TierDomain;

const PRIORITY_DOMAINS: Record<string, PriorityDomain> = tiers.domains;

/** Country groups for the SCRN flow order: products of the first group go first. Empty — order unchanged. */
const REGIONS: string[][][] = tiers.regions.map((region) => region.apps);

/** Country group index of a product; products outside the groups go last */
export function regionRank(...appNames: string[]): number {
  const index = REGIONS.findIndex((region) =>
    region.some((aliases) => appNames.some((name) => matches(name, aliases))),
  );
  return index === -1 ? REGIONS.length : index;
}

/** Topics for the prompt: “business_banking — Business banking and finance…” */
export function priorityDomainHints(): string[] {
  return Object.entries(PRIORITY_DOMAINS).map(([id, domain]) => `${id} — ${domain.label}`);
}

/** Topic by the id the model picked; null — no topic or the model made a mistake */
export function findPriorityDomain(id: string | null): PriorityDomain | null {
  if (!id) return null;
  return PRIORITY_DOMAINS[id.trim().toLowerCase()] ?? null;
}

function normalize(name: string): string {
  return name
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[-_.:·,()—–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The name matches one of the variants as a whole, ignoring case, hyphens and dots */
function matches(appName: string, aliases: string[]): boolean {
  const name = normalize(appName);
  return aliases.some((alias) => normalize(alias) === name);
}

/** Product tier in the task topic; null — a regular product */
export function priorityTier(domain: PriorityDomain | null, ...appNames: string[]): PriorityTier | null {
  if (!domain) return null;
  const any = (list: string[][]) => list.some((aliases) => appNames.some((name) => matches(name, aliases)));
  if (any(domain.main)) return "main";
  if (any(domain.important)) return "important";
  return null;
}

/** Main products of the topic missing among the names — for the log */
export function missingMainApps(domain: PriorityDomain | null, appNames: string[]): string[] {
  if (!domain) return [];
  return domain.main
    .filter((aliases) => !appNames.some((name) => matches(name, aliases)))
    .map((aliases) => aliases[0]!);
}

const TIER_ORDER: Record<PriorityTier, number> = { main: 0, important: 1 };

/** For sorting: main, then important, then the rest */
export function tierRank(tier: PriorityTier | null): number {
  return tier ? TIER_ORDER[tier] : 2;
}
