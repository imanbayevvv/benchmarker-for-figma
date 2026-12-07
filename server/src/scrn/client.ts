// Screen search in SCRN (scrn.gallery) — a catalog of mobile screens, strong in CIS banks
// and services. Its text search matches app names and Russian flow titles, so screens
// are searched by tags: screen type (pattern) and app category (category).
import { z } from "zod";
import { McpService } from "../mcp/connection";
import { config } from "../config";

/** Flow name in the output language; if missing — in the other one. */
function flowName(part: { name_en?: string | null; name_ru?: string | null }): string {
  const [first, second] = config.outputLanguage === "ru" ? [part.name_ru, part.name_en] : [part.name_en, part.name_ru];
  return first || second || (config.outputLanguage === "ru" ? "Сценарий" : "Flow");
}

export const SCRN_SITE = "https://scrn.gallery";

export const scrn = new McpService({
  serviceName: "SCRN",
  url: `${SCRN_SITE}/mcp`,
  storePath: ".scrn-auth.json",
  callbackPath: "/scrn/callback",
});

const TagSchema = z.object({ _id: z.string(), name_en: z.string(), name_ru: z.string() });
export type ScrnTag = z.infer<typeof TagSchema>;
const TagListSchema = z.object({ items: z.array(TagSchema) });

const ScreenSchema = z.object({
  _id: z.string(),
  app_id: z.string(),
  type: z.string(),
  /** Full-size image id: https://scrn.gallery/cdn/{original}.jpg */
  original: z.string(),
  /** Transitions from the screen: flow_id — the flow in which this screen continues */
  zones: z.array(z.object({ flow_id: z.string().nullish() })).nullish(),
});
export type ScrnScreen = z.infer<typeof ScreenSchema>;
const ScreenListSchema = z.object({ items: z.array(ScreenSchema) });

const FlowSchema = z.object({
  _id: z.string(),
  name_en: z.string().nullish(),
  name_ru: z.string().nullish(),
  /** Path from the top flow: «Первый запуск» → «Вход» */
  parent_map: z.array(z.object({ name_en: z.string().nullish(), name_ru: z.string().nullish() })).nullish(),
  screens_full: z.array(ScreenSchema.extend({ n: z.number().optional() })),
});
export interface ScrnFlow {
  id: string;
  name: string;
  /** Flow screens in step order */
  screens: ScrnScreen[];
}

/** The flow where the screen continues via a transition; null — the screen has no transitions */
export function scrnFlowOf(screen: ScrnScreen): string | null {
  return screen.zones?.find((zone) => zone.flow_id)?.flow_id ?? null;
}

const flows = new Map<string, Promise<ScrnFlow>>();

/** A flow by steps. Cached: SCRN limits the rate, and “Search more” opens the same flows. */
export function getScrnFlow(flowId: string): Promise<ScrnFlow> {
  let flow = flows.get(flowId);
  if (!flow) {
    flow = scrn.callTool("get-flow", { id: flowId }).then((candidates) => {
      const data = parse(candidates, FlowSchema, "flow");
      const screens = [...data.screens_full]
        .sort((a, b) => (a.n ?? 0) - (b.n ?? 0))
        .filter((screen) => screen.type === "image");
      // Name with the path: «Первый запуск → Вход → О новой версии» — shows where the flow is
      const path = [...(data.parent_map ?? []), data].map((part) => flowName(part));
      return { id: data._id, name: path.join(" → "), screens };
    });
    // Errors aren't cached: next time we ask again
    flow.catch(() => flows.delete(flowId));
    flows.set(flowId, flow);
  }
  return flow;
}

const SEARCH_PAGE = 50;
const FLOWS_PAGE = 90;

const TaggedFlowSchema = z.object({ _id: z.string(), app_id: z.string() });
const TaggedFlowListSchema = z.object({ count: z.number().optional(), items: z.array(TaggedFlowSchema) });

/** Flows with these tags (flow type and app category) — in SCRN order */
export async function listScrnFlowsByTags(tagIds: string[], pages: number): Promise<{ id: string; appId: string }[]> {
  const result: { id: string; appId: string }[] = [];
  for (let page = 0; page < pages; page += 1) {
    const candidates = await scrn.callTool("list-flows", { tags: tagIds, limit: FLOWS_PAGE, skip: page * FLOWS_PAGE });
    const data = parse(candidates, TaggedFlowListSchema, "flow list");
    result.push(...data.items.map((item) => ({ id: item._id, appId: item.app_id })));
    if (data.items.length < FLOWS_PAGE || (data.count ?? 0) <= result.length) break;
  }
  return result;
}

const HitSchema = z.object({
  _id: z.string(),
  type: z.string(),
  name_en: z.string().nullish(),
  name_ru: z.string().nullish(),
  shortlink: z.string().nullish(),
});
const HitListSchema = z.object({ count: z.number().optional(), items: z.array(HitSchema) });

export interface ScrnFlowHit {
  id: string;
  /** Short app name — used to check the category */
  appShortlink: string;
}

/**
 * Flows whose title contains this word. SCRN search matches an exact part of a word,
 * no synonyms; apps and tags come first, flows later, so we page through.
 */
export async function searchScrnFlows(word: string, pages: number): Promise<ScrnFlowHit[]> {
  const hits: ScrnFlowHit[] = [];
  for (let page = 0; page < pages; page += 1) {
    const candidates = await scrn.callTool("search", { query: word, limit: SEARCH_PAGE, skip: page * SEARCH_PAGE });
    const data = parse(candidates, HitListSchema, "flow search");
    for (const item of data.items) {
      // A catalog flow has the app shortlink; without it it's a flow tag, not a flow
      if (item.type === "flow" && item.shortlink) hits.push({ id: item._id, appShortlink: item.shortlink });
    }
    if (data.items.length < SEARCH_PAGE || (data.count ?? 0) <= (page + 1) * SEARCH_PAGE) break;
  }
  return hits;
}

const CategoryAppSchema = z.object({
  _id: z.string(),
  shortlink: z.string(),
  name_en: z.string(),
  name_ru: z.string().nullish(),
});
const CategoryAppListSchema = z.object({ count: z.number().optional(), items: z.array(CategoryAppSchema) });

export interface ScrnCategoryApp {
  id: string;
  shortlink: string;
  names: string[];
}

const categoryApps = new Map<string, Promise<ScrnCategoryApp[]>>();

/** All apps of a category (“Finance” — about 60 banks). Cached: the catalog rarely changes. */
export function listScrnCategoryApps(categoryId: string): Promise<ScrnCategoryApp[]> {
  let result = categoryApps.get(categoryId);
  if (!result) {
    result = (async () => {
      const apps: ScrnCategoryApp[] = [];
      for (let page = 0; page < 6; page += 1) {
        const candidates = await scrn.callTool("list-apps", {
          tags: [categoryId],
          limit: SEARCH_PAGE,
          skip: page * SEARCH_PAGE,
        });
        const data = parse(candidates, CategoryAppListSchema, "app list");
        apps.push(...data.items.map((item) => ({ id: item._id, shortlink: item.shortlink, names: appNames(item) })));
        if (data.items.length < SEARCH_PAGE || (data.count ?? 0) <= apps.length) break;
      }
      return apps;
    })();
    result.catch(() => categoryApps.delete(categoryId));
    categoryApps.set(categoryId, result);
  }
  return result;
}

export function scrnFlowUrl(app: ScrnApp, flowId: string): string {
  return `${SCRN_SITE}/app/${app.shortlink}?tab=flows&flow=${flowId}`;
}

const AppSchema = z.object({
  shortlink: z.string(),
  name_en: z.string(),
  name_ru: z.string().nullish(),
});
export interface ScrnApp {
  name: string;
  /** All app names: Russian and English — to match against the priority product list */
  names: string[];
  shortlink: string;
}

function parse<T>(candidates: unknown[], schema: z.ZodType<T>, what: string): T {
  for (const candidate of candidates) {
    const parsed = schema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }
  throw new Error(`SCRN returned ${what} in an unexpected format`);
}

export interface ScrnVocabulary {
  /** Screen types: “Search”, “Empty State”, “Money Transfer”… */
  patterns: ScrnTag[];
  /** App categories: “Finance”, “Shopping”… */
  categories: ScrnTag[];
  /** Flow types SCRN tags flows with: «Онбординг», «Денежные переводы»… */
  flowTags: ScrnTag[];
}

// The tag vocabulary rarely changes — keep it while the server runs
let vocabulary: ScrnVocabulary | null = null;

async function listTags(type: "pattern" | "category" | "flow"): Promise<ScrnTag[]> {
  const searchType = type === "flow" ? "flows" : "screens";
  const candidates = await scrn.callTool("list-tags", { types: [type], flat: true, searchType });
  return parse(candidates, TagListSchema, "tag list").items;
}

export async function getScrnVocabulary(): Promise<ScrnVocabulary> {
  if (vocabulary) return vocabulary;
  const [patterns, categories, flowTags] = await Promise.all([
    listTags("pattern"),
    listTags("category"),
    listTags("flow"),
  ]);
  vocabulary = { patterns, categories, flowTags };
  return vocabulary;
}

/** Image screens that have all the given tags. */
export async function listScrnScreens(tagIds: string[], limit: number): Promise<ScrnScreen[]> {
  const candidates = await scrn.callTool("list-screens", { tags: tagIds, contentType: "image", limit });
  return parse(candidates, ScreenListSchema, "screen list").items.filter((screen) => screen.type === "image");
}

const apps = new Map<string, Promise<ScrnApp>>();

/** App name and address. Cached so the same thing isn't asked twice. */
export function getScrnApp(appId: string): Promise<ScrnApp> {
  let app = apps.get(appId);
  if (!app) {
    app = scrn.callTool("get-app", { id: appId }).then((candidates) => {
      const data = parse(candidates, AppSchema, "app");
      return { name: data.name_ru || data.name_en, names: appNames(data), shortlink: data.shortlink };
    });
    // Errors aren't cached: next time we ask again
    app.catch(() => apps.delete(appId));
    apps.set(appId, app);
  }
  return app;
}

function appNames(data: { name_en: string; name_ru?: string | null }): string[] {
  return [data.name_en, data.name_ru].filter((name): name is string => Boolean(name));
}

export function scrnImageUrl(screen: ScrnScreen): string {
  return `${SCRN_SITE}/cdn/${screen.original}.jpg`;
}

export function scrnScreenUrl(app: ScrnApp, screen: ScrnScreen): string {
  return `${SCRN_SITE}/app/${app.shortlink}?screen=${screen._id}`;
}
