// Screen search in Mobbin through its official MCP.
import { z } from "zod";
import { McpService } from "../mcp/connection";

const SEARCH_TIMEOUT_MS = 120_000;

export const mobbin = new McpService({
  serviceName: "Mobbin",
  url: "https://api.mobbin.com/mcp",
  storePath: ".mobbin-auth.json",
  callbackPath: "/mobbin/callback",
  // Mobbin allows 60 requests a minute per user: stay a bit under, the rest wait in a queue
  maxRequestsPerMinute: 55,
});

const FlowSearchSchema = z.object({
  has_next_page: z.boolean().optional(),
  flows: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      mobbin_url: z.string(),
      app_name: z.string(),
      screens: z.array(
        z.object({
          screen_id: z.string(),
          image_url: z.string(),
          position: z.number(),
        }),
      ),
    }),
  ),
});
export type MobbinFlow = z.infer<typeof FlowSearchSchema>["flows"][number];

export interface MobbinFlowSearchParams {
  query: string;
  platform: "ios" | "web";
  page: number;
  taskIntent: string;
}

/** Flows (sequences of screens). If the query has a product name, Mobbin searches within it. */
export async function searchMobbinFlows(
  params: MobbinFlowSearchParams,
): Promise<{ flows: MobbinFlow[]; hasNextPage: boolean }> {
  const candidates = await mobbin.callTool(
    "search_flows",
    {
      query: params.query,
      platform: params.platform,
      limit: 10,
      page: params.page,
      image_format: "jpg",
      output_destination: "design_tool",
      output_tool: "Figma",
      task_intent: params.taskIntent,
    },
    SEARCH_TIMEOUT_MS,
  );
  for (const candidate of candidates) {
    const parsed = FlowSearchSchema.safeParse(candidate);
    if (parsed.success) return { flows: parsed.data.flows, hasNextPage: parsed.data.has_next_page ?? false };
  }
  throw new Error("Mobbin returned flows in an unexpected format");
}

/** Link to a screen in Mobbin by its id */
export function mobbinScreenUrl(screenId: string): string {
  return `https://mobbin.com/screens/${screenId}`;
}
