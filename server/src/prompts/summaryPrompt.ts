import { config } from "../config";
import type { Prompt, PromptImage } from "../llm";

/** Language of the summary: the designer reads it */
const OUTPUT_LANGUAGE = {
  en: '- In English, including stat ("7 of 9"). Product names and UI terms can stay as they are.',
  ru: "- In Russian, including stat («7 из 9»). Product names and UI terms can stay as they are.",
} as const;

const SYSTEM = () => `You help a product designer wrap up competitive research.
You get a task and screenshots of other products' flows: each group is one product's flow, step by step.
Look at the screens and write one short market summary — not a review of each product.

standards — how the market solves this task: 3–5 items, most common first. Where possible, give a number in stat:
how many groups out of all do it this way ("7 of 9"). Example: stat "7 of 9", text "Roles are set up on a separate team page".

takeaways — what to consider and adopt for this task: 3–5 concrete items, one sentence each.

highlights — interesting finds: unusual or especially good solutions most products don't have.
Name the group that has it. 1–5 items; if there's nothing unusual — an empty list.

How to write:
- Briefly: each item is one sentence of 8–12 words, no filler, no period at the end.
- Only what is visible on the screens. Don't invent features that aren't visible.
- Concretely: "Section permissions are toggles in a right-side panel", not "convenient interface".
${OUTPUT_LANGUAGE[config.outputLanguage]}
- In item text, call products by name ("Revolut Business"), not by id. Don't list products.
- Write group ids (G1, G2…) only in the group field of highlights.`;

export interface SummaryGroup {
  id: string;
  name: string;
  /** How many screens of the group are shown */
  screens: number;
}

export function buildSummaryPrompt(requirements: string, groups: SummaryGroup[], images: PromptImage[]): Prompt {
  const list = groups.map((group) => `${group.id}: ${group.name} — screens: ${group.screens}`).join("\n");
  const task = requirements.trim()
    ? `Task:\n\n<requirements>\n${requirements}\n</requirements>`
    : "There is no task text: summarize the flows themselves.";
  return {
    system: SYSTEM(),
    images,
    user: `${task}\n\nGroups (${groups.length} in total):\n${list}\n\nThe screenshots above are labeled with the group id and step number. Write the market summary.`,
  };
}
