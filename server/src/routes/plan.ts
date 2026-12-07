import { Hono } from "hono";
import { PlanRequestSchema, ScenarioPlanSchema, type PlanResponse } from "@benchmarker/shared";
import { prepareBenchmarkSources } from "../benchmark";
import { UserFacingError } from "../errors";
import { t } from "../i18n";
import { generate } from "../llm";
import { buildScenarioPrompt } from "../prompts/scenarioPrompt";
import { getRequirements } from "../requirements";

export const planRoute = new Hono();

// Task flows — before the search, so the designer picks one
planRoute.post("/plan", async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = PlanRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new UserFacingError(t.badRequest, 400);
  }

  const { requirements: input, platforms, sources: chosen } = parsed.data;
  const requirements = await getRequirements({ text: input });

  // Check sign-in to the sources before calling the model, so money isn't wasted;
  // also load the SCRN tag vocabulary — the model chooses from it
  const sources = await prepareBenchmarkSources(platforms, chosen);

  console.log("Finding task flows…");
  const plan = await generate(
    buildScenarioPrompt(requirements, platforms, sources.scrnHints),
    ScenarioPlanSchema,
  );
  console.log(`Flows: ${plan.scenarios.map((scenario) => scenario.title).join(" | ")}`);
  return c.json<PlanResponse>({ plan, notices: sources.notices });
});
