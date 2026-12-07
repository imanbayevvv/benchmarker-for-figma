import { z } from "zod";

// Task platform. Picked in the plugin; it decides which screens to search.
export const PLATFORMS = ["mobile", "desktop"] as const;
export const PlatformSchema = z.enum(PLATFORMS);
export type Platform = z.infer<typeof PlatformSchema>;

// Where a screen comes from. The label is shown under the screen on the canvas.
export const SCREEN_SOURCES = ["mobbin", "scrn"] as const;
export const ScreenSourceSchema = z.enum(SCREEN_SOURCES);
export type ScreenSource = z.infer<typeof ScreenSourceSchema>;

export const SCREEN_SOURCE_LABELS: Record<ScreenSource, string> = {
  mobbin: "Mobbin",
  scrn: "SCRN",
};

// Where to search for flows: the designer picks with checkboxes. SCRN is mobile only.
export const SEARCH_SOURCES = ["mobbin", "scrn"] as const;
export const SearchSourceSchema = z.enum(SEARCH_SOURCES);
export type SearchSource = z.infer<typeof SearchSourceSchema>;
export const SearchSourcesSchema = z.array(SearchSourceSchema).min(1);

// A task flow — one user job from start to result.
// searchNames — how to search such flows in Mobbin, scrnPattern — screen type tag for SCRN.
export const ScenarioSchema = z.object({
  title: z.string().describe("A flow as a user action, 2–6 words, in the language from the instructions: \"Assign a role to an employee\""),
  searchNames: z
    .array(z.string())
    .describe(
      '5–6 short English names, 1–4 words each, as products call such a section or action: "access controls", "team permissions"',
    ),
  scrnFlowTags: z
    .array(z.string())
    .describe("1–3 flow types from the SCRN vocabulary, exactly as listed: «Онбординг», «Денежные переводы»"),
  scrnWords: z
    .array(z.string())
    .describe(
      "3–6 short Russian words or word pairs, as apps name the process: «первый запуск», «регистрац», «вход»",
    ),
  scrnPattern: z
    .string()
    .nullable()
    .describe("Key screen type of the flow from the SCRN vocabulary, exactly as listed, or null"),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

// What the model returns before the search: task flows, the first is the main one.
// priorityDomain — task topic for the priority product list (business banking, cards, delivery…).
export const ScenarioPlanSchema = z.object({
  taskIntent: z
    .string()
    .describe("One short English sentence: what the task is, without company or people names"),
  scrnCategory: z.string().nullable().describe("SCRN app category from the list, exactly as listed, or null"),
  priorityDomain: z
    .string()
    .nullable()
    .describe("Topic id from the list of topics with priority products, exactly as listed, or null"),
  scenarios: z.array(ScenarioSchema).describe("1 to 3 flows, the first is the main one"),
});
export type ScenarioPlan = z.infer<typeof ScenarioPlanSchema>;

// What goes into the search: the picked flow and the fields shared by the task.
export const ScenarioSearchSchema = z.object({
  taskIntent: z.string(),
  scrnCategory: z.string().nullable(),
  priorityDomain: z.string().nullable(),
  scenario: ScenarioSchema,
});
export type ScenarioSearch = z.infer<typeof ScenarioSearchSchema>;

/** How important the product is in the task topic: main, important or regular (null) */
export const PRIORITY_TIERS = ["main", "important"] as const;
export const PriorityTierSchema = z.enum(PRIORITY_TIERS);
export type PriorityTier = z.infer<typeof PriorityTierSchema>;


