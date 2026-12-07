// The only place that knows which LLM is used.
// The rest of the code calls generate(prompt, schema) and gets data matching the schema.
// To switch to another provider, change only this file.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { config } from "./config";
import { UserFacingError } from "./errors";
import { t } from "./i18n";


/** An image the model should look at. The label goes before the image. */
export interface PromptImage {
  label: string;
  mediaType: "image/jpeg" | "image/png";
  /** Image in base64 */
  data: string;
}

export interface Prompt {
  system: string;
  user: string;
  /** Images are shown to the model before the user text */
  images?: PromptImage[];
}

type Attempt<T> = { ok: true; data: T } | { ok: false; reason: string };

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new UserFacingError(
      t.noApiKey,
    );
  }
  client ??= new Anthropic();
  return client;
}

/**
 * Sends the prompt to the model and returns the answer validated by the schema.
 * If the answer fails validation — one retry, then a clear error.
 */
export async function generate<T extends z.ZodType>(
  prompt: Prompt,
  schema: T,
): Promise<z.infer<T>> {
  const first = await requestOnce(prompt, schema);
  if (first.ok) return first.data;
  console.warn(`Model answer failed schema validation (${first.reason}). Retrying.`);

  const second = await requestOnce(prompt, schema);
  if (second.ok) return second.data;
  console.error(`Retry failed validation too: ${second.reason}`);

  throw new UserFacingError(
    t.schemaFailed,
    502,
  );
}

async function requestOnce<T extends z.ZodType>(
  prompt: Prompt,
  schema: T,
): Promise<Attempt<z.infer<T>>> {
  const anthropic = getClient();
  let response;
  try {
    response = await anthropic.beta.messages.parse({
      model: config.model,
      max_tokens: 16000,
      // If the model refuses to answer for safety reasons,
      // the server retries the request on a fallback model by itself.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: config.effort,
        format: betaZodOutputFormat(schema),
      },
      system: prompt.system,
      messages: [{ role: "user", content: userContent(prompt) }],
    });
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    if (error instanceof Anthropic.APIError) throw toUserFacingError(error);
    // Anything else — an answer came, but didn't parse as JSON matching the schema.
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }

  if (response.stop_reason === "refusal") {
    throw new UserFacingError(
      t.refused,
      422,
    );
  }
  if (response.stop_reason === "max_tokens") {
    return { ok: false, reason: "answer cut off by max_tokens" };
  }

  const result = schema.safeParse(response.parsed_output);
  if (!result.success) {
    return { ok: false, reason: result.error.message };
  }
  return { ok: true, data: result.data };
}

function userContent(prompt: Prompt): Anthropic.Beta.BetaContentBlockParam[] | string {
  if (!prompt.images || prompt.images.length === 0) return prompt.user;
  const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const image of prompt.images) {
    blocks.push({ type: "text", text: image.label });
    blocks.push({
      type: "image",
      source: { type: "base64", media_type: image.mediaType, data: image.data },
    });
  }
  blocks.push({ type: "text", text: prompt.user });
  return blocks;
}

function toUserFacingError(error: InstanceType<typeof Anthropic.APIError>): UserFacingError {
  console.error("Model API error:", error.status, error.message);

  if (error instanceof Anthropic.AuthenticationError) {
    return new UserFacingError(t.keyRejected, 401);
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return new UserFacingError(t.noModelAccess, 401);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new UserFacingError(t.rateLimited, 429);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new UserFacingError(t.modelUnreachable, 503);
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new UserFacingError(t.modelBadRequest, 502);
  }
  if (error.status === 529 || error instanceof Anthropic.InternalServerError) {
    return new UserFacingError(t.modelOverloaded, 503);
  }
  return new UserFacingError(t.modelError(error.status), 502);
}
