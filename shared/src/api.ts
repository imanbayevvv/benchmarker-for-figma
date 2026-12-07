import { z } from "zod";
import {
  PlatformSchema,
  PriorityTierSchema,
  ScenarioPlanSchema,
  ScenarioSearchSchema,
  ScreenSourceSchema,
  SearchSourcesSchema,
} from "./benchmark";

// Contract between the plugin and the server.

// POST /plan — task flows. The model reads the requirements, no search yet.

export const PlanRequestSchema = z.object({
  requirements: z.string().min(1),
  platforms: z.array(PlatformSchema).min(1),
  sources: SearchSourcesSchema,
});
export type PlanRequest = z.infer<typeof PlanRequestSchema>;

export const PlanResponseSchema = z.object({
  plan: ScenarioPlanSchema,
  /** Source messages to show as is */
  notices: z.array(z.string()),
});
export type PlanResponse = z.infer<typeof PlanResponseSchema>;

// POST /search — similar flows of other products: a few per product, main products first.
// No images in the answer, only URLs: the plugin loads them via /images when a card is viewed.
// “Search more” — the same flow and the list of what was shown, to avoid repeats.

export const SearchRequestSchema = z.object({
  platforms: z.array(PlatformSchema).min(1),
  sources: SearchSourcesSchema,
  search: ScenarioSearchSchema,
  /** Ids of flows that were already in the deck */
  excludeFlowIds: z.array(z.string()),
  /** Products already picked: their flows aren't shown again */
  excludeApps: z.array(z.string()),
});
export type SearchRequest = z.infer<typeof SearchRequestSchema>;

/** A product flow in the deck */
export const FlowCardSchema = z.object({
  id: z.string(),
  app: z.string(),
  priority: PriorityTierSchema.nullable(),
  platform: PlatformSchema,
  source: ScreenSourceSchema,
  /** Flow name in the source */
  name: z.string(),
  /** Link to the flow in the source */
  url: z.string(),
  /** Steps in order: the plugin requests each image from the server by imageUrl */
  screens: z.array(z.object({ imageUrl: z.string(), sourceUrl: z.string() })),
});
export type FlowCard = z.infer<typeof FlowCardSchema>;

export const SearchResponseSchema = z.object({
  flows: z.array(FlowCardSchema),
  /** Source messages to show as is */
  notices: z.array(z.string()),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

// POST /images — step images in base64: the plugin only talks to our server.

export const ImagesRequestSchema = z.object({
  urls: z.array(z.string()).min(1).max(40),
});
export type ImagesRequest = z.infer<typeof ImagesRequestSchema>;

export const ImagesResponseSchema = z.object({
  /** In the order of urls; null — the image failed to download */
  images: z.array(z.string().nullable()),
});
export type ImagesResponse = z.infer<typeof ImagesResponseSchema>;

/** Server error response body. The text is shown by the UI as is, in the configured language. */
export const ErrorResponseSchema = z.object({
  error: z.string(),
  /** Sign-in page link if a third-party service needs a sign-in to continue */
  authUrl: z.string().optional(),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

export const SERVER_URL = "http://localhost:3001";
