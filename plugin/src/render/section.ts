// Placement on the page: in a separate white section, to the right of everything already there, not on top.
// Spacing: 100 inside a section, 20 between sections,
// section corner radius 100.

const SECTION_PADDING = 100;
/** Section corner radius */
const SECTION_RADIUS = 100;
/** A new section to the right of everything on the page */
const GAP_FROM_PAGE = 200;
/** The summary sits right next to the flows it was made from */
const GAP_TO_NEIGHBOUR = 20;

const WHITE: Paint[] = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];

export function placeInNewSection(name: string, content: SceneNode): SectionNode {
  const page = figma.currentPage;
  const existing = page.children.filter((node) => node !== content);

  const section = figma.createSection();
  section.name = name;
  section.fills = WHITE;
  section.cornerRadius = SECTION_RADIUS;
  section.appendChild(content);
  content.x = SECTION_PADDING;
  content.y = SECTION_PADDING;
  fitToContent(section);

  if (existing.length === 0) {
    section.x = 0;
    section.y = 0;
  } else {
    section.x = Math.max(...existing.map((node) => node.x + node.width)) + GAP_FROM_PAGE;
    section.y = Math.min(...existing.map((node) => node.y));
  }
  return section;
}

/** A new section to the right of an area (e.g. the selected flows), aligned to its top */
export function placeRightOf(area: Rect, name: string, content: SceneNode): SectionNode {
  const section = placeInNewSection(name, content);
  section.x = area.x + area.width + GAP_TO_NEIGHBOUR;
  section.y = area.y;
  return section;
}

function fitToContent(section: SectionNode): void {
  const children = section.children;
  if (children.length === 0) return;
  section.resizeWithoutConstraints(
    Math.max(...children.map((child) => child.x + child.width)) + SECTION_PADDING,
    Math.max(...children.map((child) => child.y + child.height)) + SECTION_PADDING,
  );
}
