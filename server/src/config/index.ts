// Server settings. Defaults are in server/config.default.json (in git).
// Your own settings go to server/config.json (not in git): list only what you change.
// Nested sources, fonts, limits and taskCard extend the defaults; other keys replace them entirely.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { ConfigSchema, TiersSchema, type Config, type Tiers } from "./schema";

export type { Config, TierDomain, Tiers } from "./schema";

const SERVER_DIR = fileURLToPath(new URL("../../", import.meta.url));
const MERGED_KEYS = ["sources", "fonts", "limits", "taskCard"] as const;

type Json = Record<string, unknown>;

/** Limits of the removed whole-product and multi-product modes: old configs may still list them, they are ignored */
const REMOVED_LIMITS = ["productFlowScreens", "mobbinProductPages"];

function readJson(name: string): Json {
  const path = join(SERVER_DIR, name);
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`Can't read server/${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(`server/${name} must be a JSON object.`);
  return value as Json;
}

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function merge(defaults: Json, own: Json): Json {
  const result: Json = { ...defaults, ...own };
  for (const key of MERGED_KEYS) {
    const base = defaults[key];
    const override = own[key];
    if (isObject(base) && isObject(override)) result[key] = { ...base, ...override };
  }
  return result;
}

function parse<T>(schema: z.ZodType<T>, value: unknown, where: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) fail(`${where} has invalid settings:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

/**
 * v0.1.x called it `language` (it also switched the UI). The UI is English only now,
 * so the old value is the output language.
 */
function migrateLanguage(own: Json): Json {
  if (!("language" in own)) return own;
  const { language, ...rest } = own;
  if ("outputLanguage" in rest) {
    console.warn("server/config.json: \"language\" is no longer used — \"outputLanguage\" wins. You can delete \"language\".");
    return rest;
  }
  console.warn(`server/config.json: "language" was renamed to "outputLanguage" (the UI is English only). Using "${String(language)}" for now — please rename it.`);
  return { ...rest, outputLanguage: language };
}

/** v0.1.0 used `"taskCard": null` for "off": that means the default (off) now */
function dropNullTaskCard(own: Json): Json {
  if (own.taskCard !== null) return own;
  const { taskCard: _off, ...rest } = own;
  return rest;
}

function warnRemovedLimits(own: Json): void {
  const limits = own.limits;
  if (!isObject(limits)) return;
  const found = REMOVED_LIMITS.filter((name) => name in limits);
  if (found.length > 0) {
    console.warn(`server/config.json: limits ${found.join(", ")} are no longer used (whole-product modes were removed) — you can delete them.`);
  }
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function load(): { config: Config; tiers: Tiers } {
  const defaults = readJson("config.default.json");
  const own = migrateLanguage(
    dropNullTaskCard(existsSync(join(SERVER_DIR, "config.json")) ? readJson("config.json") : {}),
  );
  warnRemovedLimits(own);
  const config = parse(ConfigSchema, merge(defaults, own), "server/config.json");
  const tiers = config.tiersFile
    ? parse(TiersSchema, readJson(config.tiersFile), `server/${config.tiersFile}`)
    : config.tiers;
  return { config, tiers };
}

const loaded = load();

export const config: Config = loaded.config;
/** Tier list of priority products by topic and the country order for SCRN */
export const tiers: Tiers = loaded.tiers;
