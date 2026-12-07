// Draws the market summary:
// a white section to the right of the flows with three cards — a colored panel with a large heading on the left,
// content on the right. Summary — dark panel and numbers, “what to adopt” — light green with a numbered list,
// finds — purple with “product · flow” tiles.
import type { FontSettings, Summary } from "@benchmarker/shared";
import { canvasText } from "../i18n";
import { loadFonts, type Fonts } from "./fonts";
import { fixWidth, padding, paragraph, solid, stack, text } from "./nodes";
import { placeInNewSection, placeRightOf } from "./section";

const CARD_BG = solid(0.957, 0.961, 0.98); // #F4F5FA
const WHITE = solid(1, 1, 1);
const STRONG = solid(0.176, 0.18, 0.196); // #2D2E32
const MEDIUM_TEXT = solid(0.384, 0.388, 0.404); // #626367
const NUMBER_BG = solid(175 / 255, 235 / 255, 7 / 255); // #AFEB07
const NUMBER_TEXT = solid(0, 0, 0); // #000000

const CARD_WIDTH = 2288;
const PANEL_WIDTH = 736;
const CARD_GAP = 64;
const BODY_WIDTH = CARD_WIDTH - PANEL_WIDTH - CARD_GAP; // 1488, of which 64 is right padding
const CONTENT_WIDTH = BODY_WIDTH - 64; // 1424
const GAP_BETWEEN_CARDS = 100;

interface PanelStyle {
  fill: RGB;
  /** Color of the blurred glow lines */
  glow: RGB;
  title: RGB;
  inset: number;
}

const rgb = (hex: number): RGB => ({ r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 });

const PANELS: Record<"summary" | "takeaways" | "highlights", PanelStyle> = {
  summary: { fill: rgb(0x0b0b0b), glow: rgb(0x00ab75), title: rgb(0xffffff), inset: 64 },
  takeaways: { fill: rgb(0xafeb07), glow: rgb(0xafeb07), title: rgb(0x000000), inset: 48 },
  highlights: { fill: rgb(0x8945ff), glow: rgb(0x8945ff), title: rgb(0xffffff), inset: 48 },
};

/** Glow lines on the panel: coordinates from the reference design, in panel coordinates */
const GLOW_LINES: [number, number, number, number][] = [
  [367.16, 581.117, 959.16, 175.499],
  [943.406, 465.414, 1662.41, 316.414],
  [658.559, 1305.81, 1093.56, 1118.63],
  [165.732, 965.461, 865.932, 715.165],
  [971.748, 968.338, 1545.69, 495.561],
];
/** Offset of the glow drawing relative to the panel (as in the reference) */
const GLOW_OFFSET = { x: -602.4, y: -104 };

export async function renderSummary(
  summary: Summary,
  fontSettings: FontSettings,
  anchor: Rect | null,
): Promise<SectionNode> {
  const fonts = await loadFonts(fontSettings);
  const root = stack(canvasText.names.summarySection, "VERTICAL", GAP_BETWEEN_CARDS);
  try {
    if (summary.standards.length > 0) {
      root.appendChild(card(canvasText.names.summaryCard, PANELS.summary, standards(summary, fonts), fonts));
    }
    if (summary.takeaways.length > 0) {
      root.appendChild(card(canvasText.names.takeawaysCard, PANELS.takeaways, takeaways(summary, fonts), fonts));
    }
    if (summary.highlights.length > 0) {
      root.appendChild(card(canvasText.names.highlightsCard, PANELS.highlights, highlights(summary, fonts), fonts));
    }
  } catch (error) {
    root.remove();
    throw error;
  }
  return anchor ? placeRightOf(anchor, canvasText.names.summarySection, root) : placeInNewSection(canvasText.names.summarySection, root);
}

/** Card: colored panel with a heading on the left, content on the right */
function card(title: string, style: PanelStyle, body: FrameNode, fonts: Fonts): FrameNode {
  const node = stack(title.replace("\n", " "), "HORIZONTAL", CARD_GAP);
  node.fills = CARD_BG;
  node.cornerRadius = 60;
  node.clipsContent = true;
  fixWidth(node, CARD_WIDTH);

  const panel = stack(canvasText.names.panel, "VERTICAL", 0);
  panel.fills = [{ type: "SOLID", color: style.fill }];
  panel.cornerRadius = 48;
  panel.clipsContent = true;
  panel.paddingTop = panel.paddingLeft = style.inset;
  panel.paddingRight = style.inset === 64 ? 64 : 0;
  panel.paddingBottom = style.inset;
  fixWidth(panel, PANEL_WIDTH);
  addGlow(panel, style.glow);
  const heading = paragraph(title, fonts.heading, 80, [{ type: "SOLID", color: style.title }], PANEL_WIDTH - style.inset - panel.paddingRight);
  heading.lineHeight = { unit: "PERCENT", value: 125 };
  panel.appendChild(heading);

  node.appendChild(panel);
  // Panel height is Fill: it stretches to the full card height
  panel.layoutSizingVertical = "FILL";
  node.appendChild(body);
  return node;
}

/** Blurred thick lines in the panel color — a soft glow, as in the reference */
function addGlow(panel: FrameNode, color: RGB): void {
  for (const [x1, y1, x2, y2] of GLOW_LINES) {
    const line = figma.createLine();
    line.name = canvasText.names.glow;
    const dx = x2 - x1;
    const dy = y2 - y1;
    line.resize(Math.hypot(dx, dy), 0);
    line.strokes = [{ type: "SOLID", color }];
    line.strokeWeight = 40;
    line.effects = [
      {
        type: "DROP_SHADOW",
        color: { r: 0.27, g: 0.54, b: 1, a: 0.25 },
        offset: { x: 0, y: 4 },
        radius: 60,
        spread: 0,
        visible: true,
        blendMode: "NORMAL",
      },
      { type: "LAYER_BLUR", blurType: "NORMAL", radius: 159, visible: true } as BlurEffect,
    ];
    panel.appendChild(line);
    line.layoutPositioning = "ABSOLUTE";
    line.rotation = (-Math.atan2(dy, dx) * 180) / Math.PI;
    line.x = GLOW_OFFSET.x + x1;
    line.y = GLOW_OFFSET.y + y1;
  }
}

function body(name: string, gap: number): FrameNode {
  const node = stack(name, "VERTICAL", gap);
  node.paddingTop = node.paddingBottom = node.paddingRight = 64;
  fixWidth(node, BODY_WIDTH);
  return node;
}

function whiteCard(name: string, direction: "VERTICAL" | "HORIZONTAL", gap: number, width: number): FrameNode {
  const node = stack(name, direction, gap);
  node.fills = WHITE;
  node.cornerRadius = 20;
  padding(node, 28);
  fixWidth(node, width);
  return node;
}

function standards(summary: Summary, fonts: Fonts): FrameNode {
  const node = body(canvasText.names.standards, 0);
  const grid = stack(canvasText.names.standardsGrid, "HORIZONTAL", 16);
  grid.layoutWrap = "WRAP";
  grid.counterAxisSpacing = 16;
  fixWidth(grid, CONTENT_WIDTH);
  const width = Math.floor((CONTENT_WIDTH - 16 * 2) / 3); // 464
  for (const item of summary.standards) {
    const cardNode = whiteCard(item.text, "VERTICAL", 10, width);
    if (item.stat) {
      const stat = paragraph(item.stat, fonts.heading, 40, STRONG, width - 56);
      stat.lineHeight = { unit: "PERCENT", value: 130 };
      cardNode.appendChild(stat);
    }
    cardNode.appendChild(paragraph(item.text, fonts.textMedium, 20, STRONG, width - 56));
    grid.appendChild(cardNode);
  }
  node.appendChild(grid);
  return node;
}

function takeaways(summary: Summary, fonts: Fonts): FrameNode {
  const node = body(canvasText.names.takeaways, 16);
  summary.takeaways.forEach((item, index) => {
    const row = whiteCard(item, "HORIZONTAL", 20, CONTENT_WIDTH);
    row.counterAxisAlignItems = "CENTER";
    row.appendChild(numberBadge(String(index + 1), fonts));
    row.appendChild(paragraph(item, fonts.textSemibold, 24, STRONG, CONTENT_WIDTH - 56 - 44 - 20));
    node.appendChild(row);
  });
  return node;
}

function highlights(summary: Summary, fonts: Fonts): FrameNode {
  const node = body(canvasText.names.highlights, 16);
  for (const item of summary.highlights) {
    const cardNode = whiteCard(item.group, "VERTICAL", 0, CONTENT_WIDTH);
    cardNode.appendChild(paragraph(item.group, fonts.textSemibold, 20, STRONG, CONTENT_WIDTH - 56));
    cardNode.appendChild(paragraph(item.text, fonts.text, 18, MEDIUM_TEXT, CONTENT_WIDTH - 56));
    node.appendChild(cardNode);
  }
  return node;
}

/** Number in a lime square, black digits */
function numberBadge(characters: string, fonts: Fonts): FrameNode {
  const node = figma.createFrame();
  node.name = canvasText.names.number;
  node.layoutMode = "HORIZONTAL";
  node.primaryAxisSizingMode = "FIXED";
  node.counterAxisSizingMode = "FIXED";
  node.primaryAxisAlignItems = "CENTER";
  node.counterAxisAlignItems = "CENTER";
  node.resize(44, 44);
  node.cornerRadius = 12;
  node.fills = NUMBER_BG;
  node.appendChild(text(characters, fonts.uiBold, 20, NUMBER_TEXT));
  return node;
}
