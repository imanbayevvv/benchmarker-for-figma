// A mark on the sections the plugin places, so the next steps know them without reading what is inside.
// Checking a mark is one cheap read per selected layer: no traversal of the tree.

const KEY = "benchmarker";

/** What the plugin knows about a section it placed */
export interface PlacedMarker {
  /** Flows in the section when it was placed */
  flows: number;
  screens: number;
}

export function markPlaced(section: SectionNode, marker: PlacedMarker): void {
  section.setPluginData(KEY, JSON.stringify({ kind: "flows", ...marker }));
}

/** null — not a section placed by the plugin */
export function readMarker(node: SceneNode): PlacedMarker | null {
  const raw = node.getPluginData(KEY);
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return null;
    const { kind, flows, screens } = data as Record<string, unknown>;
    if (kind !== "flows" || typeof flows !== "number" || typeof screens !== "number") return null;
    return { flows, screens };
  } catch {
    return null;
  }
}
