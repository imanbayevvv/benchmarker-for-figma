// Market summary: the model looks at the screens of the selected groups and writes one overall summary.
// The plugin sends the images — it exports them from the canvas, so the screen source doesn't matter here.

import { SummaryDraftSchema, type Summary, type SummaryRequest } from "@benchmarker/shared";
import { UserFacingError } from "./errors";
import { t } from "./i18n";
import { generate, type PromptImage } from "./llm";
import { buildSummaryPrompt, type SummaryGroup } from "./prompts/summaryPrompt";

/** The model's limit is 100 images at a time; the plugin stays within 60, this is a safeguard */
const MAX_IMAGES = 100;
/** The model doesn't accept images heavier than ~5 MB */
const MAX_IMAGE_BASE64 = 5_000_000;

export async function summarize(request: SummaryRequest): Promise<Summary> {
  const groups: SummaryGroup[] = request.groups.map((group, index) => ({
    id: `G${index + 1}`,
    name: group.name,
    screens: group.images.length,
  }));

  const images: PromptImage[] = request.groups.flatMap((group, index) =>
    group.images
      .filter((image) => image.length <= MAX_IMAGE_BASE64)
      .map((image, step) => ({
        label: `G${index + 1} · ${group.name} — step ${step + 1}`,
        mediaType: image.startsWith("iVBOR") ? ("image/png" as const) : ("image/jpeg" as const),
        data: image,
      })),
  );
  if (images.length === 0) throw new UserFacingError(t.noSummaryScreens, 400);
  if (images.length > MAX_IMAGES) {
    throw new UserFacingError(t.tooManySummaryScreens(images.length), 400);
  }

  const draft = await generate(buildSummaryPrompt(request.requirements, groups, images), SummaryDraftSchema);
  const names = new Map(groups.map((group) => [group.id, group.name]));
  // If the model still wrote internal ids like G3, G4 in the text — replace them with product names
  const readable = (value: string) =>
    value.replace(/\bG(\d+)\b/g, (match, number: string) => productName(names.get(`G${number}`)) ?? match);
  return {
    standards: draft.standards.map((item) => ({ stat: item.stat, text: readable(item.text) })),
    takeaways: draft.takeaways.map(readable),
    highlights: draft.highlights.map((item) => ({
      group: names.get(item.group.trim().toUpperCase()) ?? readable(item.group),
      text: readable(item.text),
    })),
  };
}

/** “Revolut Business · View access controls” → “Revolut Business”: the product is enough in the item text */
function productName(groupName: string | undefined): string | undefined {
  return groupName?.split(" · ")[0];
}
