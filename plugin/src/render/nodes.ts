// Shared drawing building blocks: auto layout frames and text.

export const REGULAR: FontName = { family: "Inter", style: "Regular" };
export const MEDIUM: FontName = { family: "Inter", style: "Medium" };
export const SEMIBOLD: FontName = { family: "Inter", style: "Semi Bold" };
export const BOLD: FontName = { family: "Inter", style: "Bold" };

export function solid(r: number, g: number, b: number): Paint[] {
  return [{ type: "SOLID", color: { r, g, b } }];
}

/** Auto layout frame without a fill, hugging its content */
export function stack(name: string, direction: "VERTICAL" | "HORIZONTAL", gap: number): FrameNode {
  const frame = figma.createFrame();
  frame.name = name;
  frame.layoutMode = direction;
  frame.primaryAxisSizingMode = "AUTO";
  frame.counterAxisSizingMode = "AUTO";
  frame.itemSpacing = gap;
  frame.fills = [];
  frame.clipsContent = false;
  return frame;
}

export function text(characters: string, font: FontName, size: number, fills: Paint[]): TextNode {
  const node = figma.createText();
  node.fontName = font;
  node.fontSize = size;
  node.characters = characters;
  node.fills = fills;
  return node;
}

/** Fixed-width text: wraps by words, height hugs the content */
export function paragraph(
  characters: string,
  font: FontName,
  size: number,
  fills: Paint[],
  width: number,
): TextNode {
  const node = text(characters, font, size, fills);
  node.lineHeight = { unit: "PERCENT", value: 130 };
  node.textAutoResize = "HEIGHT";
  node.resize(width, node.height);
  return node;
}

export function padding(frame: FrameNode, vertical: number, horizontal: number = vertical): void {
  frame.paddingTop = frame.paddingBottom = vertical;
  frame.paddingLeft = frame.paddingRight = horizontal;
}

/** Sets a fixed width on a frame; height keeps hugging the content */
export function fixWidth(frame: FrameNode, width: number): void {
  frame.resize(width, Math.max(frame.height, 1));
  if (frame.layoutMode === "VERTICAL") frame.counterAxisSizingMode = "FIXED";
  else frame.primaryAxisSizingMode = "FIXED";
}
