// Draws flows: one white “Examples” section with products one under another,
// each with a caption and its screens in a row by steps. The section goes to the right of everything on the page.
// Layout: 100 padding inside the section, 100 between products.
import { SCREEN_SOURCE_LABELS } from "@benchmarker/shared";
import { canvasText, t } from "../i18n";
import { markPlaced } from "../marker";
import type { RenderFlow as Flow } from "../messages";
import { REGULAR, SEMIBOLD, solid, stack, text } from "./nodes";
import { placeInNewSection } from "./section";

const TEXT = solid(0.13, 0.14, 0.16);
const MUTED = solid(0.45, 0.47, 0.51);
const BORDER = solid(0.89, 0.9, 0.92);

/** Screen width on the canvas; height follows the image proportions */
const SCREEN_WIDTH: Record<Flow["platform"], number> = { mobile: 320, desktop: 720 };
const GAP_BETWEEN_FLOWS = 100;

export interface FlowsRenderResult {
  section: SectionNode;
  flows: number;
  screens: number;
}

export async function renderFlows(flows: Flow[], title = canvasText.names.flowsSection): Promise<FlowsRenderResult> {
  await Promise.all([figma.loadFontAsync(REGULAR), figma.loadFontAsync(SEMIBOLD)]);

  const root = stack(title, "VERTICAL", GAP_BETWEEN_FLOWS);
  let screens = 0;
  let placed = 0;
  try {
    for (const flow of flows) {
      const { node, count } = await buildFlow(flow);
      if (count === 0) {
        node.remove();
        continue;
      }
      root.appendChild(node);
      screens += count;
      placed += 1;
    }
    if (screens === 0) throw new Error(t.noImagesPlaced);
  } catch (error) {
    root.remove();
    throw error;
  }
  const section = placeInNewSection(title, root);
  // The summary step recognizes the section by this mark, without reading what is inside
  markPlaced(section, { flows: placed, screens });
  return { section, flows: placed, screens };
}

async function buildFlow(flow: Flow): Promise<{ node: FrameNode; count: number }> {
  const node = stack(`${flow.app} · ${flow.name}`, "VERTICAL", 32);

  const heading = stack(canvasText.names.heading, "VERTICAL", 8);
  const title = text(`${flow.app} · ${flow.name}`, SEMIBOLD, 40, TEXT);
  title.setRangeHyperlink(0, title.characters.length, { type: "URL", value: flow.url });
  heading.appendChild(title);
  heading.appendChild(text(describe(flow), REGULAR, 18, MUTED));
  node.appendChild(heading);

  const row = stack(canvasText.names.screens, "HORIZONTAL", 40);
  let count = 0;
  for (const [index, screen] of flow.screens.entries()) {
    const card = await buildScreen(screen, flow.platform, index);
    if (!card) continue;
    row.appendChild(card);
    count += 1;
  }
  node.appendChild(row);
  return { node, count };
}

function describe(flow: Flow): string {
  return `${SCREEN_SOURCE_LABELS[flow.source]} · ${canvasText.platforms[flow.platform]} · ${canvasText.stepsCount(flow.screens.length)}`;
}

async function buildScreen(
  screen: Flow["screens"][number],
  platform: Flow["platform"],
  index: number,
): Promise<FrameNode | null> {
  let image: Image;
  let size: { width: number; height: number };
  try {
    image = figma.createImage(figma.base64Decode(screen.imageBase64));
    size = await image.getSizeAsync();
  } catch (error) {
    // E.g. an image larger than 4096 px — Figma doesn't accept those
    console.warn(`Screen ${index + 1} wasn't placed:`, error);
    return null;
  }

  const width = SCREEN_WIDTH[platform];
  const picture = figma.createRectangle();
  picture.name = canvasText.names.screen;
  picture.resize(width, Math.round((width * size.height) / size.width));
  picture.fills = [{ type: "IMAGE", imageHash: image.hash, scaleMode: "FILL" }];
  picture.cornerRadius = 12;
  picture.strokes = BORDER;
  picture.strokeWeight = 1;

  const caption = text(canvasText.step(index + 1), REGULAR, 16, MUTED);
  caption.setRangeHyperlink(0, caption.characters.length, { type: "URL", value: screen.sourceUrl });

  const card = stack(canvasText.step(index + 1), "VERTICAL", 12);
  card.appendChild(picture);
  card.appendChild(caption);
  return card;
}
