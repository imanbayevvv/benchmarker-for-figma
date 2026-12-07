// Groups of screens in the canvas selection — for the market summary.
// A selected section or frame is one group (usually “Product · flow”), images inside are its screens.
// If the images themselves are selected, their parent is the group.
// Counted only on demand (the designer opens the summary step or runs it), in one bounded pass:
// a whole page of designed screens must not freeze Figma.
import { Budget } from "./budget";

/** Smaller than this — icons and logos, not screens */
const MIN_SCREEN_SIDE = 160;
/** Long side of an exported image: enough for the model and keeps the request small */
const EXPORT_LONG_SIDE = 1400;
/** Layers looked at most when counting screens */
const COUNT_MAX_NODES = 20_000;
/** How long counting may take */
const COUNT_BUDGET_MS = 1000;

export interface SelectionGroup {
  id: string;
  name: string;
  screens: SceneNode[];
}

export type SelectionGroups =
  | { kind: "groups"; groups: SelectionGroup[] }
  /** Too many layers to count within the limits: select fewer flows */
  | { kind: "too-big" };

/** Screens under each layer of the selection, by layer id */
type ScreensUnder = Map<string, SceneNode[]>;

export async function readSelectionGroups(isStale: () => boolean = () => false): Promise<SelectionGroups> {
  const groups = new Map<string, SelectionGroup>();
  const budget = new Budget(COUNT_BUDGET_MS, isStale);
  const visited = { count: 0 };
  for (const node of figma.currentPage.selection) {
    if (isScreen(node)) {
      const parent = node.parent;
      const key = parent && parent.type !== "PAGE" ? parent.id : node.id;
      const name = parent && parent.type !== "PAGE" ? parent.name : node.name;
      const group = groups.get(key) ?? { id: key, name, screens: [] };
      group.screens.push(node);
      groups.set(key, group);
      continue;
    }
    const under = await screensUnder(node, budget, visited);
    if (!under) return { kind: "too-big" };
    for (const group of containerGroups(node, node.name, under)) groups.set(group.id, group);
  }
  for (const group of groups.values()) group.screens = inReadingOrder(group.screens);
  return { kind: "groups", groups: [...groups.values()] };
}

/**
 * One pass over a selected container: finds the screens and notes, for every layer on the way,
 * which screens are under it. Doesn't go into screens, instances or hidden layers.
 * null — the limits were exceeded.
 */
async function screensUnder(root: SceneNode, budget: Budget, visited: { count: number }): Promise<ScreensUnder | null> {
  const under: ScreensUnder = new Map();
  const stack: SceneNode[] = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    visited.count += 1;
    if (visited.count > COUNT_MAX_NODES || !(await budget.next())) return null;
    if (node !== root && isScreen(node)) {
      // Note the screen in each of its containers up to the selected one
      let parent = node.parent;
      while (parent && parent.type !== "PAGE" && parent.type !== "DOCUMENT") {
        const screens = under.get(parent.id) ?? [];
        screens.push(node);
        under.set(parent.id, screens);
        if (parent.id === root.id) break;
        parent = parent.parent;
      }
      continue;
    }
    if (node.type === "INSTANCE" || !("children" in node) || !node.visible) continue;
    for (const child of node.children) stack.push(child);
  }
  return under;
}

/**
 * Groups inside a selected container. A “Flows” section or a section with several products' flows
 * is split by product; a single product flow stays one group.
 * Wrappers with a single meaningful layer are passed through, keeping the outer name.
 */
function containerGroups(node: SceneNode, name: string, under: ScreensUnder): SelectionGroup[] {
  const screens = under.get(node.id) ?? [];
  if (screens.length === 0 || !("children" in node)) return [];
  const screenIds = new Set(screens.map((screen) => screen.id));

  const kids = node.children
    .map((child) => ({ child, count: under.get(child.id)?.length ?? 0, screen: screenIds.has(child.id) }))
    .filter((kid) => kid.count > 0 || kid.screen);
  const ownScreens = kids.some((kid) => kid.screen);

  const only = kids[0];
  if (kids.length === 1 && only && !ownScreens) return containerGroups(only.child, name, under);

  // Split only if the children are flows (mostly several screens each), not single steps
  const multi = kids.filter((kid) => kid.count >= 2).length;
  if (!ownScreens && kids.length >= 2 && multi * 2 > kids.length) {
    return kids.flatMap((kid) => containerGroups(kid.child, kid.child.name, under));
  }
  return [{ id: node.id, name, screens }];
}

/** A layer with an image fill, screen-sized */
function isScreen(node: SceneNode): boolean {
  if (!node.visible || !("fills" in node) || !Array.isArray(node.fills)) return false;
  const fills = node.fills as readonly Paint[];
  if (!fills.some((paint) => paint.type === "IMAGE" && paint.visible !== false)) return false;
  return Math.min(node.width, node.height) >= MIN_SCREEN_SIDE;
}

/** Left to right, top to bottom: that's the order of flow steps */
function inReadingOrder(nodes: SceneNode[]): SceneNode[] {
  // Each box is read once: reading layer properties is the slow part
  const boxes = new Map(
    nodes.map((node) => [node.id, node.absoluteBoundingBox ?? { x: node.x, y: node.y, width: 0, height: 0 }]),
  );
  const box = (node: SceneNode) => boxes.get(node.id)!;
  return [...nodes].sort((a, b) => {
    const ra = box(a);
    const rb = box(b);
    const sameRow = Math.abs(ra.y - rb.y) < Math.min(ra.height, rb.height) / 2;
    return sameRow ? ra.x - rb.x : ra.y - rb.y;
  });
}

/** Screen image as base64 jpg, scaled down to a reasonable size */
export async function exportScreen(node: SceneNode): Promise<string> {
  const scale = Math.min(2, EXPORT_LONG_SIDE / Math.max(node.width, node.height));
  const bytes = await node.exportAsync({ format: "JPG", constraint: { type: "SCALE", value: scale } });
  return figma.base64Encode(bytes);
}

/** Bounds of the selection: the summary goes to the right of them */
export function selectionBounds(): Rect | null {
  const boxes = figma.currentPage.selection
    .map((node) => node.absoluteBoundingBox)
    .filter((box): box is Rect => box !== null);
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x, y, width: right - x, height: bottom - y };
}
