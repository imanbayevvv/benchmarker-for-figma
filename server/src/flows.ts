// Similar flows of other products for the deck: a few flows per product, main products first.
// Part of the screen source: reachable from outside only through benchmark.ts.

import type { FlowCard, Platform, ScenarioSearch } from "@benchmarker/shared";
import type { BenchmarkSources } from "./benchmark";
import { config } from "./config";
import { RateLimitError, UserFacingError } from "./errors";
import { t } from "./i18n";
import { mobbinScreenUrl, searchMobbinFlows, type MobbinFlow } from "./mobbin/client";
import { inBatches } from "./download";
import {
  findPriorityDomain,
  missingMainApps,
  priorityTier,
  regionRank,
  tierRank,
  type PriorityDomain,
} from "./priority";
import {
  getScrnApp,
  getScrnFlow,
  listScrnCategoryApps,
  listScrnFlowsByTags,
  listScrnScreens,
  scrnFlowOf,
  scrnFlowUrl,
  scrnImageUrl,
  scrnScreenUrl,
  searchScrnFlows,
  type ScrnCategoryApp,
  type ScrnFlowHit,
  type ScrnScreen,
  type ScrnTag,
} from "./scrn/client";

/** How many matching flows of one product are shown in a row */
const FLOWS_PER_APP = config.limits.flowsPerProduct;
/** How many SCRN flows to open per search: SCRN limits the request rate */
const SCRN_OPEN_LIMIT = config.limits.scrnFlowsToOpen;
/** How many flow steps are shown */
const MAX_FLOW_SCREENS = config.limits.flowScreens;
/** How many pages of Mobbin flows to check per phrasing */
const MOBBIN_PAGES = config.limits.mobbinPages;
/** How many short flow names are sent to Mobbin */
const MOBBIN_QUERIES = config.limits.mobbinQueries;
/** How many flow types to search in SCRN */
const SCRN_FLOW_TAGS = config.limits.scrnFlowTags;
/** How many pages of flows of one type to check (90 each) */
const SCRN_TAG_PAGES = config.limits.scrnTagPages;
/** How many Russian flow words to search in SCRN */
const SCRN_WORDS = config.limits.scrnWords;
/** How many pages of SCRN results to check per word */
const SCRN_WORD_PAGES = config.limits.scrnWordPages;
/** Fallback: how many apps of the category to check by screen type */
const SCRN_FALLBACK_APPS = config.limits.scrnFallbackApps;
/** How many screens of the needed type to request from one app */
const SCRN_APP_SCREENS = config.limits.scrnScreensPerApp;
/** How many SCRN requests to run at once: it limits the rate and answers “429” */
const SCRN_AT_ONCE = config.limits.scrnParallelRequests;
/** How many SCRN flows of different apps to open */
const SCRN_FLOWS = config.limits.scrnProducts;

const MOBBIN_PLATFORM: Record<Platform, "ios" | "web"> = { mobile: "ios", desktop: "web" };

/** What was already in the deck: not shown again */
export interface FlowExclusions {
  flowIds: string[];
  /** “platform:product” — picked products */
  apps: string[];
}

export async function findFlowCards(
  search: ScenarioSearch,
  platforms: Platform[],
  sources: BenchmarkSources,
  exclude: FlowExclusions,
): Promise<{ flows: FlowCard[]; notices: string[] }> {
  const domain = findPriorityDomain(search.priorityDomain);
  console.log(
    domain
      ? `Priority products: topic “${search.priorityDomain}”`
      : "No priority products for this topic: ranking by similarity only",
  );
  let failures = 0;
  /** Mobbin kept saying “too many requests”: some of its flows are missing */
  const mobbinStatus = { rateLimited: false };
  async function safely(what: string, find: () => Promise<FlowCard[]>): Promise<FlowCard[]> {
    try {
      return await find();
    } catch (error) {
      if (error instanceof UserFacingError) throw error;
      failures += 1;
      console.warn(`Search for ${what} failed:`, error);
      return [];
    }
  }

  const queries = [...new Set(search.scenario.searchNames.map((name) => name.trim()).filter(Boolean))].slice(
    0,
    MOBBIN_QUERIES,
  );
  const pattern = sources.scrn ? findTag(sources.scrn.patterns, search.scenario.scrnPattern) : null;
  const category = sources.scrn ? findTag(sources.scrn.categories, search.scrnCategory) : null;

  // All searches run at once
  const perPlatform = await Promise.all(
    platforms.map(async (platform) => {
      const lists = await Promise.all([
        sources.mobbin
          ? safely(`Mobbin flows (${platform})`, () =>
              searchMobbin(queries, platform, search.taskIntent, domain, mobbinStatus),
            )
          : Promise.resolve([]),
        platform === "mobile" && sources.scrn
          ? safely("SCRN flows", () =>
              searchScrn(
                findTags(sources.scrn?.flowTags ?? [], search.scenario.scrnFlowTags),
                search.scenario.scrnWords,
                pattern,
                category,
                domain,
              ),
            )
          : Promise.resolve([]),
      ]);
      return interleave(lists);
    }),
  );

  // Per product — up to FLOWS_PER_APP matching flows in a row, best first: in the deck they can be
  // skipped with “Other product”. Product order comes from the sources: Mobbin — main products first,
  // SCRN — by country groups; platforms and sources alternate so none ends up at the end of the deck.
  const seenIds = new Set(exclude.flowIds);
  const excludedApps = new Set(exclude.apps.map((app) => app.toLowerCase()));
  const byApp = new Map<string, FlowCard[]>();
  for (const flow of interleave(perPlatform)) {
    const app = `${flow.platform}:${flow.app}`.toLowerCase();
    if (seenIds.has(flow.id) || excludedApps.has(app) || flow.screens.length === 0) continue;
    seenIds.add(flow.id);
    const group = byApp.get(app) ?? [];
    if (group.length < FLOWS_PER_APP) group.push(flow);
    byApp.set(app, group);
  }
  const flows = [...byApp.values()].flat();
  logMissingMainApps(domain, flows);

  if (flows.length === 0) {
    if (mobbinStatus.rateLimited) throw new UserFacingError(t.mobbinRateLimited, 429);
    const nothing =
      exclude.flowIds.length > 0
        ? t.noNewFlows
        : t.noFlows;
    throw new UserFacingError(
      failures > 0 ? t.flowsFailed : nothing,
      502,
    );
  }
  return { flows, notices: mobbinStatus.rateLimited ? [t.mobbinRateLimited] : [] };
}

/** Interleaves source lists so none pushes out another */
function interleave<T>(lists: T[][]): T[] {
  const result: T[] = [];
  for (let step = 0; lists.some((list) => step < list.length); step += 1) {
    for (const list of lists) {
      const item = list[step];
      if (item !== undefined) result.push(item);
    }
  }
  return result;
}

/** Mobbin: flows by several short names; per product — the most similar one first */
async function searchMobbin(
  queries: string[],
  platform: Platform,
  taskIntent: string,
  domain: PriorityDomain | null,
  status: { rateLimited: boolean },
): Promise<FlowCard[]> {
  const perQuery = await Promise.all(
    queries.map(async (query) => {
      const found: MobbinFlow[] = [];
      try {
        for (let page = 1; page <= MOBBIN_PAGES; page += 1) {
          const { flows, hasNextPage } = await searchMobbinFlows({
            query,
            platform: MOBBIN_PLATFORM[platform],
            page,
            taskIntent,
          });
          found.push(...flows);
          if (!hasNextPage) break;
        }
      } catch (error) {
        // Keep what this name already found; the designer is told the results are incomplete
        if (!(error instanceof RateLimitError)) throw error;
        status.rateLimited = true;
      }
      return found.map((flow) => mobbinCard(flow, platform, domain));
    }),
  );
  // Main products first, the rest in order of similarity
  return interleave(perQuery)
    .map((flow, index) => ({ flow, index }))
    .sort((a, b) => tierRank(a.flow.priority) - tierRank(b.flow.priority) || a.index - b.index)
    .map((item) => item.flow);
}

function mobbinCard(flow: MobbinFlow, platform: Platform, domain: PriorityDomain | null): FlowCard {
  return {
    id: `mobbin:${flow.id}`,
    app: flow.app_name,
    priority: priorityTier(domain, flow.app_name),
    platform,
    source: "mobbin",
    name: flow.name,
    url: flow.mobbin_url,
    screens: [...flow.screens]
      .sort((a, b) => a.position - b.position)
      .slice(0, MAX_FLOW_SCREENS)
      .map((screen) => ({ imageUrl: screen.image_url, sourceUrl: mobbinScreenUrl(screen.screen_id) })),
  };
}

/**
 * SCRN: first flows of the needed type («Онбординг») — SCRN tags flows with them, that's the most precise.
 * Then by Russian words in the title («первый запуск»). Only apps of the task category.
 * If there are few flows — fallback: go through the category apps and take a flow with a screen of the needed type.
 * Per app — up to FLOWS_PER_APP flows in a row. Order: by country groups from the tier list, main products first inside.
 */
async function searchScrn(
  flowTags: ScrnTag[],
  words: string[],
  pattern: ScrnTag | null,
  category: ScrnTag | null,
  domain: PriorityDomain | null,
): Promise<FlowCard[]> {
  const apps = category ? await listScrnCategoryApps(category._id).catch((): ScrnCategoryApp[] => []) : [];
  const inCategory = new Set(apps.map((app) => app.shortlink));
  const shortlinkById = new Map(apps.map((app) => [app.id, app.shortlink]));

  const perTag = await Promise.all(
    flowTags.slice(0, SCRN_FLOW_TAGS).map((tag) =>
      listScrnFlowsByTags(category ? [tag._id, category._id] : [tag._id], SCRN_TAG_PAGES).catch(
        (): { id: string; appId: string }[] => [],
      ),
    ),
  );
  const tagged: ScrnFlowHit[] = interleave(perTag).map((flow) => ({
    id: flow.id,
    appShortlink: shortlinkById.get(flow.appId) ?? flow.appId,
  }));

  const perWord = await Promise.all(
    [...new Set(words.map((word) => word.trim()).filter(Boolean))]
      .slice(0, SCRN_WORDS)
      .map((word) => searchScrnFlows(word, SCRN_WORD_PAGES).catch((): ScrnFlowHit[] => [])),
  );
  // Per app — up to FLOWS_PER_APP flows, in the order found
  const flowsByApp = new Map<string, string[]>();
  // Flows of the needed type first, then those found by words
  for (const hit of [...tagged, ...interleave(perWord)]) {
    if (inCategory.size > 0 && !inCategory.has(hit.appShortlink)) continue;
    const list = flowsByApp.get(hit.appShortlink) ?? [];
    if (list.length < FLOWS_PER_APP && !list.includes(hit.id)) list.push(hit.id);
    flowsByApp.set(hit.appShortlink, list);
  }

  if (pattern && flowsByApp.size < SCRN_FLOWS) {
    const rest = byRegion(
      apps.filter((app) => !flowsByApp.has(app.shortlink)),
      (app) => app.names,
      domain,
    ).slice(0, SCRN_FALLBACK_APPS);
    const found = await inBatches(rest, SCRN_AT_ONCE, async (app) => {
      const screens = await listScrnScreens([app.id, pattern._id], SCRN_APP_SCREENS).catch((): ScrnScreen[] => []);
      const flowId = screens.map(scrnFlowOf).find((id): id is string => id !== null);
      return flowId ? { shortlink: app.shortlink, flowId } : null;
    });
    for (const item of found) {
      if (item && flowsByApp.size < SCRN_FLOWS && !flowsByApp.has(item.shortlink)) {
        flowsByApp.set(item.shortlink, [item.flowId]);
      }
    }
  }

  // App order — by country groups from the tier list. Open the first flow of each app first,
  // then the rest — until the limit: SCRN limits the request rate
  const names = new Map(apps.map((app) => [app.shortlink, app.names]));
  const ordered = byRegion([...flowsByApp.keys()].slice(0, SCRN_FLOWS), (app) => names.get(app) ?? [app], domain);
  const toOpen = new Set<string>();
  for (let round = 0; round < FLOWS_PER_APP; round += 1) {
    for (const app of ordered) {
      const flowId = flowsByApp.get(app)?.[round];
      if (flowId && toOpen.size < SCRN_OPEN_LIMIT) toOpen.add(flowId);
    }
  }
  const opened = new Map<string, FlowCard>();
  const cards = await inBatches([...toOpen], SCRN_AT_ONCE, (flowId) => scrnCard(flowId, domain).catch(() => null));
  [...toOpen].forEach((flowId, index) => {
    const card = cards[index];
    if (card) opened.set(flowId, card);
  });
  return ordered.flatMap((app) =>
    (flowsByApp.get(app) ?? []).flatMap((flowId) => {
      const card = opened.get(flowId);
      return card ? [card] : [];
    }),
  );
}

/** By country groups from the tier list, then the rest; inside — main and important products first */
function byRegion<T>(items: T[], names: (item: T) => string[], domain: PriorityDomain | null): T[] {
  return items
    .map((item, index) => ({ item, index, region: regionRank(...names(item)), tier: tierRank(priorityTier(domain, ...names(item))) }))
    .sort((a, b) => a.region - b.region || a.tier - b.tier || a.index - b.index)
    .map((entry) => entry.item);
}

async function scrnCard(flowId: string, domain: PriorityDomain | null): Promise<FlowCard | null> {
  const flow = await getScrnFlow(flowId);
  const first = flow.screens[0];
  if (!first) return null;
  const app = await getScrnApp(first.app_id);
  return {
    id: `scrn:${flow.id}`,
    app: app.name,
    priority: priorityTier(domain, ...app.names),
    platform: "mobile",
    source: "scrn",
    name: flow.name,
    url: scrnFlowUrl(app, flow.id),
    screens: flow.screens.slice(0, MAX_FLOW_SCREENS).map((screen) => ({
      imageUrl: scrnImageUrl(screen),
      sourceUrl: scrnScreenUrl(app, screen),
    })),
  };
}

/** Tags by the names the model picked (Russian or English, case-insensitive) */
function findTags(tags: ScrnTag[], names: string[]): ScrnTag[] {
  const wanted = new Set(names.map((name) => name.trim().toLowerCase()));
  return tags.filter((tag) => wanted.has(tag.name_ru.toLowerCase()) || wanted.has(tag.name_en.toLowerCase()));
}

/** Tag by the name the model picked. Case-insensitive: the model may get a letter wrong. */
function findTag(tags: ScrnTag[], name: string | null): ScrnTag | null {
  if (!name) return null;
  const wanted = name.trim().toLowerCase();
  return tags.find((tag) => tag.name_en.toLowerCase() === wanted) ?? null;
}

function logMissingMainApps(domain: PriorityDomain | null, flows: FlowCard[]): void {
  const missing = missingMainApps(domain, flows.map((flow) => flow.app));
  if (missing.length > 0) console.log(`Main products missing from results: ${missing.join(", ")}`);
}
