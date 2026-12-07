import { Hono } from "hono";
import { ImagesRequestSchema, type ImagesResponse } from "@benchmarker/shared";
import { downloadImages } from "../benchmark";
import { UserFacingError } from "../errors";
import { t } from "../i18n";

export const imagesRoute = new Hono();

// Flow step images: the plugin asks for them when a card is viewed — not all at once
imagesRoute.post("/images", async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = ImagesRequestSchema.safeParse(body);
  if (!parsed.success) throw new UserFacingError(t.badRequest, 400);
  return c.json<ImagesResponse>({ images: await downloadImages(parsed.data.urls) });
});
