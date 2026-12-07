// Default way to get the task: the text inside the selected frames or text layers.
// Bounded on purpose: a selection of a whole section of screens must not freeze Figma.
// 1. A quick check before any traversal: only a text layer or a frame with few children is read on its own.
//    A bigger selection is read only when the designer asks for it (“Use selection”).
// 2. The read itself: only text layers, found by Figma's fast search, in portions, within a time budget.
import { Budget } from "./budget";

/** Read on its own: a few text layers or a frame with this many children at most (all selected layers together) */
const SMALL_SELECTION_PARTS = 40;
/** …and this many layers one level deeper: a flow of screens has few children, but each of them is big */
const SMALL_SELECTION_GRANDCHILDREN = 200;
/** Text layers read at most */
const MAX_TEXT_LAYERS = 300;
/** Characters read at most */
const MAX_CHARS = 20_000;
/** Layers looked at most: parts of the selection plus the text layers found */
const MAX_NODES = 3000;
/** Screens carry image fills; a task description rarely has more than one picture */
const MAX_IMAGES = 1;
/** How long one read may take */
const READ_BUDGET_MS = 1000;

export type SelectionText =
  | { kind: "text"; text: string }
  /** Nothing selected, or no text inside */
  | { kind: "empty" }
  /** The quick check says the selection is big: not read until the designer asks */
  | { kind: "large" }
  /** Too much text or made of screens: not a task description */
  | { kind: "unsuitable" }
  /** The read took too long and was stopped */
  | { kind: "timeout" };

export interface ReadOptions {
  /** The designer asked to read the selection (“Use selection”): skip the quick check */
  force: boolean;
  /** A newer read has started: stop */
  isStale: () => boolean;
}

/**
 * Before any traversal: a few text layers or frames with few children (two levels are looked at,
 * nothing deeper). Sections are never small.
 */
function isSmall(selection: readonly SceneNode[]): boolean {
  if (selection.length > SMALL_SELECTION_PARTS) return false;
  let parts = 0;
  let grandchildren = 0;
  for (const node of selection) {
    if (node.type === "SECTION") return false;
    if (!("children" in node)) {
      parts += 1;
      continue;
    }
    const children = node.children;
    parts += children.length;
    if (parts > SMALL_SELECTION_PARTS) return false;
    for (const child of children) {
      if (!("children" in child)) continue;
      grandchildren += child.children.length;
      if (grandchildren > SMALL_SELECTION_GRANDCHILDREN) return false;
    }
  }
  return true;
}

export async function readSelectionText(options: ReadOptions): Promise<SelectionText> {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) return { kind: "empty" };
  if (!options.force && !isSmall(selection)) return { kind: "large" };

  const budget = new Budget(READ_BUDGET_MS, options.isStale);
  const lines: string[] = [];
  const seen = { nodes: 0, chars: 0, images: 0 };

  /** Adds text layers in order. false — the limits are exceeded */
  function add(texts: readonly TextNode[]): boolean {
    for (const text of texts) {
      const line = text.characters.trim();
      if (!line) continue;
      lines.push(line);
      seen.chars += line.length;
      if (lines.length > MAX_TEXT_LAYERS || seen.chars > MAX_CHARS) return false;
    }
    return true;
  }

  /** A selected layer or a child of a selected frame. false — not a task description */
  function readPart(node: SceneNode): boolean {
    seen.nodes += 1;
    if (!node.visible) return true;
    if (node.type === "TEXT") return add([node]);
    if (hasImage(node) && ++seen.images > MAX_IMAGES) return false;
    if (!("findAllWithCriteria" in node)) return true;
    const texts = node.findAllWithCriteria({ types: ["TEXT"] });
    seen.nodes += texts.length;
    if (lines.length + texts.length > MAX_TEXT_LAYERS || seen.nodes > MAX_NODES) return false;
    return add(inReadingOrder(texts.filter((text) => text.visible)));
  }

  for (const root of inReadingOrder(selection)) {
    if (!(await budget.next())) return { kind: "timeout" };
    if (!root.visible) continue;
    if (root.type === "TEXT" || !("children" in root)) {
      if (!readPart(root)) return { kind: "unsuitable" };
      continue;
    }
    if (hasImage(root) && ++seen.images > MAX_IMAGES) return { kind: "unsuitable" };
    const children = root.children;
    // A frame with hundreds of layers in a row is not a task description; don't even sort them
    if (children.length > MAX_TEXT_LAYERS) return { kind: "unsuitable" };
    for (const child of inReadingOrder(children)) {
      if (!(await budget.next())) return { kind: "timeout" };
      if (!readPart(child)) return { kind: "unsuitable" };
    }
  }
  return lines.length > 0 ? { kind: "text", text: lines.join("\n") } : { kind: "empty" };
}

function hasImage(node: SceneNode): boolean {
  if (!("fills" in node) || !Array.isArray(node.fills)) return false;
  return (node.fills as readonly Paint[]).some((paint) => paint.type === "IMAGE" && paint.visible !== false);
}

/** Top to bottom, left to right: the order a person reads a frame */
function inReadingOrder<T extends SceneNode>(nodes: readonly T[]): T[] {
  const boxes = new Map(nodes.map((node) => [node.id, node.absoluteBoundingBox ?? { x: 0, y: 0, width: 0, height: 0 }]));
  const box = (node: T) => boxes.get(node.id)!;
  return [...nodes].sort((a, b) => {
    const ra = box(a);
    const rb = box(b);
    const sameRow = Math.abs(ra.y - rb.y) < Math.min(ra.height, rb.height) / 2;
    return sameRow ? ra.x - rb.x : ra.y - rb.y;
  });
}
