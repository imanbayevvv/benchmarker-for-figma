import { Hono } from "hono";
import { SearchRequestSchema, type SearchResponse } from "@benchmarker/shared";
import { findFlowCards, prepareBenchmarkSources } from "../benchmark";
import { UserFacingError } from "../errors";
import { t } from "../i18n";

export const searchRoute = new Hono();

// Similar flows of other products for the deck. “Search more” — the same flow, without what was shown.
searchRoute.post("/search", async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = SearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new UserFacingError(t.badRequest, 400);
  }

  const { platforms, sources: chosen, search, excludeFlowIds, excludeApps } = parsed.data;
  const sources = await prepareBenchmarkSources(platforms, chosen);
  if (excludeFlowIds.length > 0) console.log(`Searching for more, flows already shown: ${excludeFlowIds.length}`);
  console.log(
    `Flow: ${search.scenario.title} — ${search.scenario.searchNames.join(" | ")}`,
  );

  const { flows, notices } = await findFlowCards(search, platforms, sources, {
    flowIds: excludeFlowIds,
    apps: excludeApps,
  });
  console.log(`Flows in the deck: ${flows.length}`);
  return c.json<SearchResponse>({ flows, notices: [...sources.notices, ...notices] });
});
