// Server settings schema: server/config.default.json, with server/config.json on top.
import { z } from "zod";
import { FontSettingsSchema, OutputLanguageSchema, TaskCardSettingsSchema } from "@benchmarker/shared";

/** A product and all its names in the catalogs: ["T-Bank", "Т-Банк", "Tinkoff"] */
const AliasesSchema = z.array(z.string().min(1)).min(1);

export const TierDomainSchema = z.object({
  /** Topic label for the model: it picks the task topic by it */
  label: z.string().min(1),
  /** Main products: always first when they are in the results */
  main: z.array(AliasesSchema),
  /** Important: right after the main ones */
  important: z.array(AliasesSchema),
});
export type TierDomain = z.infer<typeof TierDomainSchema>;

export const TiersSchema = z.object({
  domains: z.record(z.string(), TierDomainSchema),
  /** SCRN flow order by country: products of the first group go first. Empty — order unchanged. */
  regions: z.array(z.object({ name: z.string(), apps: z.array(AliasesSchema) })),
});
export type Tiers = z.infer<typeof TiersSchema>;

const count = z.number().int().min(1);

export const LimitsSchema = z.object({
  /** How many flows of one product are shown in a row */
  flowsPerProduct: count,
  /** How many flow steps are shown in the deck */
  flowScreens: count,
  /** How many short flow names are sent to Mobbin */
  mobbinQueries: count,
  /** How many pages of Mobbin flows to check per name */
  mobbinPages: count,
  /** How many flow types to search in SCRN */
  scrnFlowTags: count,
  /** How many pages of flows of one type to check (90 each) */
  scrnTagPages: count,
  /** How many Russian flow words to search in SCRN */
  scrnWords: count,
  /** How many pages of SCRN results to check per word */
  scrnWordPages: count,
  /** How many SCRN products go into the deck */
  scrnProducts: count,
  /** How many SCRN flows to open per search: SCRN limits the request rate */
  scrnFlowsToOpen: count,
  /** Fallback: how many apps of the category to check by screen type */
  scrnFallbackApps: count,
  /** How many screens of the needed type to request from one app */
  scrnScreensPerApp: count,
  /** How many SCRN requests to run at once */
  scrnParallelRequests: count,
  /** How many images to download at once */
  downloadsAtOnce: count,
});

export const ConfigSchema = z.object({
  /** Language of model answers, canvas names and SCRN flow names: en or ru. The UI is always English. */
  outputLanguage: OutputLanguageSchema,
  model: z.string().min(1),
  effort: z.enum(["low", "medium", "high", "xhigh", "max"]),
  sources: z.object({ scrn: z.boolean() }),
  taskCard: TaskCardSettingsSchema,
  fonts: FontSettingsSchema,
  /** How many screens in total go to the model for a summary; the model's limit is 100 images */
  summaryScreens: z.number().int().min(2).max(100),
  limits: LimitsSchema,
  /** Tier list file in the server folder; if set, it replaces tiers */
  tiersFile: z.string().min(1).nullable(),
  tiers: TiersSchema,
});
export type Config = z.infer<typeof ConfigSchema>;
