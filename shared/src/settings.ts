import { z } from "zod";

// Settings the plugin gets from the server (GET /settings). Source: server/config.json.

/**
 * Language of what the plugin writes for you: scenario titles and the summary from the model,
 * names and captions on the canvas, SCRN flow names. The UI and errors are always English. en by default.
 */
export const OUTPUT_LANGUAGES = ["en", "ru"] as const;
export const OutputLanguageSchema = z.enum(OUTPUT_LANGUAGES);
export type OutputLanguage = z.infer<typeof OutputLanguageSchema>;

/**
 * Optional: a task card component in the Figma file, from which the plugin takes the requirements text.
 * Off by default — the plugin then reads the text of the selected frame or text layer.
 */
export const TaskCardSettingsSchema = z.object({
  /** Search for the card (inside the selection or the section in view); false — read the selection text only */
  enabled: z.boolean(),
  /** Name of the card component or layer */
  componentName: z.string().min(1),
  /** Path by layer names from the card to the requirements text */
  textPath: z.array(z.string()),
  /** Fallback: a text layer next to a heading that starts with these words; null — don't search */
  textHeading: z.string().nullable(),
  /** Path to the task title — to show which card was read */
  titlePath: z.array(z.string()),
  /** Lines containing these words (template placeholders) are skipped */
  skipLinesContaining: z.array(z.string()),
});
export type TaskCardSettings = z.infer<typeof TaskCardSettingsSchema>;

/** Font families for the summary on the canvas; if the user doesn't have them, Inter is used */
export const FontSettingsSchema = z.object({
  heading: z.string().min(1),
  text: z.string().min(1),
});
export type FontSettings = z.infer<typeof FontSettingsSchema>;

export const PluginSettingsSchema = z.object({
  outputLanguage: OutputLanguageSchema,
  /** Whether SCRN is enabled as a second source */
  scrn: z.boolean(),
  taskCard: TaskCardSettingsSchema,
  fonts: FontSettingsSchema,
  /** How many screens in total go to the model for a summary */
  summaryScreens: z.number().int().min(2).max(100),
});
export type PluginSettings = z.infer<typeof PluginSettingsSchema>;

/** Until the server answers (or if it isn't running) */
export const DEFAULT_PLUGIN_SETTINGS: PluginSettings = {
  outputLanguage: "en",
  scrn: false,
  taskCard: { enabled: false, componentName: "Task card", textPath: [], textHeading: null, titlePath: [], skipLinesContaining: [] },
  fonts: { heading: "Inter", text: "Inter" },
  summaryScreens: 60,
};
