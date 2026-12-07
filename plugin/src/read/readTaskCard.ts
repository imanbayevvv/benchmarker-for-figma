// Optional: finds the task card and takes the requirements text from it (taskCard.enabled in the server settings).
// Which component is the card and where the text is inside it — taskCard settings.
// The search is bounded: only the selection (or the section in view if nothing is selected),
// it stops at the first card and gives up after a time limit, so a huge page can't freeze the plugin.
import type { TaskCardSettings } from "@benchmarker/shared";
import { Budget } from "./budget";

export type CardNode = InstanceNode | FrameNode | ComponentNode;

export type CardSearch =
  | { kind: "card"; card: CardNode }
  | { kind: "none" }
  | { kind: "timeout" };

/** How long the search may take */
const SEARCH_TIMEOUT_MS = 1000;
/** Layers visited at most */
const SEARCH_MAX_NODES = 5000;

/**
 * First the card around the selection (the selected layer may be a text inside the card),
 * then inside the selected layers, or inside the section in view if nothing is selected.
 */
export async function findTaskCard(settings: TaskCardSettings, isStale: () => boolean): Promise<CardSearch> {
  const budget = new Budget(SEARCH_TIMEOUT_MS, isStale);
  const selection = figma.currentPage.selection;

  for (const selected of selection) {
    let node: BaseNode | null = selected;
    while (node && node.type !== "PAGE") {
      const card = await asTaskCard(node, settings.componentName);
      if (card) return { kind: "card", card };
      if (!(await budget.next())) return { kind: "timeout" };
      node = node.parent;
    }
  }

  const roots = selection.length > 0 ? selection : sectionInView();
  const visited = { count: 0 };
  for (const root of roots) {
    const result = await searchInside(root, settings.componentName, budget, visited);
    if (result) return result;
  }
  return { kind: "none" };
}

/** The top-level section under the center of the viewport: "the current section" */
function sectionInView(): SceneNode[] {
  const { x, y } = figma.viewport.center;
  const section = figma.currentPage.children.find((child) => {
    const box = child.absoluteBoundingBox;
    return (
      child.type === "SECTION" &&
      box !== null &&
      x >= box.x &&
      x <= box.x + box.width &&
      y >= box.y &&
      y <= box.y + box.height
    );
  });
  return section ? [section] : [];
}

/** Depth-first, in document order, stops at the first card. null — not found in this root. */
async function searchInside(
  root: SceneNode,
  name: string,
  budget: Budget,
  visited: { count: number },
): Promise<CardSearch | null> {
  const stack: SceneNode[] = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    visited.count += 1;
    if (visited.count > SEARCH_MAX_NODES || !(await budget.next())) return { kind: "timeout" };

    const card = await asTaskCard(node, name);
    if (card) return { kind: "card", card };
    // Not inside instances: screens are instances with deep trees, a card is found by its own name
    if (node.type !== "INSTANCE" && "children" in node) {
      for (let index = node.children.length - 1; index >= 0; index -= 1) stack.push(node.children[index]!);
    }
  }
  return null;
}

/** Returns the layer if it is a task card: a component instance or a layer with that name. */
async function asTaskCard(node: BaseNode, name: string): Promise<CardNode | null> {
  if (node.type === "INSTANCE") {
    if (node.name === name) return node;
    const main = await node.getMainComponentAsync();
    const owner = main?.parent?.type === "COMPONENT_SET" ? main.parent : main;
    return owner?.name === name ? node : null;
  }
  if ((node.type === "FRAME" || node.type === "COMPONENT") && node.name === name) return node;
  return null;
}

/** Finds a layer by path from the card root: layers in components often share names (Title, Text). */
function findByPath(root: SceneNode, path: readonly string[]): SceneNode | null {
  if (path.length === 0) return null;
  let current: SceneNode = root;
  for (const name of path) {
    const next: SceneNode | undefined =
      "children" in current ? current.children.find((child) => child.name === name) : undefined;
    if (!next) return null;
    current = next;
  }
  return current;
}

/**
 * Requirements text. First by the path in the component,
 * and if the component was changed — a text layer next to the block heading.
 */
export function cardText(card: CardNode, settings: TaskCardSettings): string {
  let node = findByPath(card, settings.textPath);
  const heading = settings.textHeading;
  if ((!node || node.type !== "TEXT") && heading) {
    const title = card.findOne(
      (candidate) => candidate.type === "TEXT" && candidate.characters.trim().startsWith(heading),
    );
    node = title?.parent && "children" in title.parent
      ? (title.parent.children.find((child) => child.type === "TEXT" && child !== title) ?? null)
      : null;
  }
  if (!node || node.type !== "TEXT") return "";

  // Lines where a template placeholder stands instead of an answer are useless for search
  return node.characters
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !settings.skipLinesContaining.some((skip) => line.includes(skip)))
    .join("\n");
}

/** Task title — to show in the plugin which card was read. */
export function cardTitle(card: CardNode, settings: TaskCardSettings): string {
  const node = findByPath(card, settings.titlePath);
  const title = node?.type === "TEXT" ? node.characters.trim() : "";
  if (!title) return settings.componentName;
  return title.length > 80 ? `${title.slice(0, 80)}…` : title;
}
