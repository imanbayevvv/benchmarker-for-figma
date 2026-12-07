import { z } from "zod";

// Market summary: one overall summary for the screen groups (product flows) selected on the canvas.

// What the model returns. It refers to groups by id from the list (G1, G2…).
export const SummaryDraftSchema = z.object({
  standards: z
    .array(
      z.object({
        stat: z.string().nullable().describe("Accent number: \"7 of 9\", \"2 of 9\"; null if there is no number"),
        text: z.string().describe("How it is done: one short sentence"),
      }),
    )
    .describe("How the market solves the task: 3 to 5 items, most common first"),
  takeaways: z.array(z.string()).describe("What to consider and adopt for this task: 3 to 5 items"),
  highlights: z
    .array(
      z.object({
        group: z.string().describe("Id of the group that has it: G1, G2…"),
        text: z.string().describe("What is unusual or well done: one or two short sentences"),
      }),
    )
    .describe("Interesting finds: 1 to 5 unusual solutions; empty if there is nothing unusual"),
});
export type SummaryDraft = z.infer<typeof SummaryDraftSchema>;

// What the server returns to the plugin: finds already have group names.
export const SummarySchema = z.object({
  standards: SummaryDraftSchema.shape.standards,
  takeaways: SummaryDraftSchema.shape.takeaways,
  highlights: z.array(z.object({ group: z.string(), text: z.string() })),
});
export type Summary = z.infer<typeof SummarySchema>;

// POST /summary — the plugin exports screen images right from the canvas and sends them here.

export const SummaryRequestSchema = z.object({
  /** Task text from the card; empty — a summary without task context */
  requirements: z.string(),
  groups: z
    .array(
      z.object({
        /** Section or frame name: usually “Product · flow” */
        name: z.string(),
        /** Screens as base64 jpg, in order */
        images: z.array(z.string()),
      }),
    )
    .min(1),
});
export type SummaryRequest = z.infer<typeof SummaryRequestSchema>;

export const SummaryResponseSchema = z.object({ summary: SummarySchema });
export type SummaryResponse = z.infer<typeof SummaryResponseSchema>;
