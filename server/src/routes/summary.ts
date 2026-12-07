import { Hono } from "hono";
import { SummaryRequestSchema, type SummaryResponse } from "@benchmarker/shared";
import { UserFacingError } from "../errors";
import { t } from "../i18n";
import { getRequirements } from "../requirements";
import { summarize } from "../summary";

export const summaryRoute = new Hono();

// Market summary for the screen groups selected on the canvas
summaryRoute.post("/summary", async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = SummaryRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new UserFacingError(t.badRequest, 400);
  }

  const requirements = parsed.data.requirements.trim()
    ? await getRequirements({ text: parsed.data.requirements })
    : "";
  const screens = parsed.data.groups.reduce((sum, group) => sum + group.images.length, 0);
  console.log(`Writing summary: ${parsed.data.groups.length} groups, ${screens} screens…`);
  const summary = await summarize({ ...parsed.data, requirements });
  console.log("Summary ready");
  return c.json<SummaryResponse>({ summary });
});
