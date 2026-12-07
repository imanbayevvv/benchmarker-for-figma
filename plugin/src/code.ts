// Plugin main thread: reads the task text and the selection, resizes the window,
// draws flows and summaries, exports images of the selected screens.
import { DEFAULT_PLUGIN_SETTINGS, type PluginSettings } from "@benchmarker/shared";
import { readMarker } from "./marker";
import type { CodeToUi, SelectionInfo, SelectionKind, UiToCode } from "./messages";
import { allocate, evenly, maxGroups, MIN_PER_GROUP } from "./read/pickScreens";
import { readTask } from "./read/readTask";
import { StaleRead } from "./read/budget";
import { exportScreen, readSelectionGroups, selectionBounds } from "./read/readSelection";
import { renderFlows } from "./render/renderFlows";
import { renderSummary } from "./render/renderSummary";
import { setOutputLanguage, t } from "./i18n";

figma.showUI(__html__, { width: 560, height: 640, themeColors: true });
// Layers hidden inside instances (unused variants, states) are skipped by every search: far less to look at
figma.skipInvisibleInstanceChildren = true;

/** Server settings: the UI sends them first */
let settings: PluginSettings = DEFAULT_PLUGIN_SETTINGS;

/** Where the summarized groups were: the summary goes to the right of them */
let summaryAnchor: Rect | null = null;

function reply(message: CodeToUi): void {
  figma.ui.postMessage(message);
}

/** Selection changes come in bursts (drag, shift-click): read once it has been calm this long */
const SELECTION_DEBOUNCE_MS = 300;

/** Grows with every selection or page change: older, slower reads see it and stop */
let selectionVersion = 0;
let selectionTimer: ReturnType<typeof setTimeout> | undefined;

/** More selected layers than this are never checked for marks: it is not one placed section */
const MAX_MARKED_CHECK = 50;

/** What is selected: one cheap read per selected layer, no traversal of the tree */
function selectionKind(): SelectionKind {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) return { kind: "none" };
  if (selection.every((node) => node.type === "TEXT")) return { kind: "text" };
  if (selection.length <= MAX_MARKED_CHECK) {
    let flows = 0;
    let screens = 0;
    let allMarked = true;
    for (const node of selection) {
      const mark = readMarker(node);
      if (!mark) {
        allMarked = false;
        break;
      }
      flows += mark.flows;
      screens += mark.screens;
    }
    if (allMarked) return { kind: "placed", flows, screens };
  }
  return { kind: "other" };
}

function onSelectionChange(): void {
  selectionVersion += 1;
  clearTimeout(selectionTimer);
  selectionTimer = setTimeout(() => void readSelection(), SELECTION_DEBOUNCE_MS);
}

/** The selection has calmed down: a cheap check of what is selected, then the task text. Screens are counted on demand. */
async function readSelection(): Promise<void> {
  reply({ type: "selection", selection: selectionKind() });
  await sendCard(false);
}

/** Task text: from the task card or the selection. force — “Use selection”, read even a large selection. */
async function sendCard(force: boolean): Promise<void> {
  const version = selectionVersion;
  const isStale = () => version !== selectionVersion;
  try {
    const card = await readTask(settings.taskCard, { force, isStale });
    if (!isStale()) reply({ type: "card", card });
  } catch (error) {
    if (error instanceof StaleRead) return;
    console.error("Couldn't read the task text:", error);
    if (!isStale()) reply({ type: "card", card: { status: "none" } });
  }
}

/** Screen groups of the selection for the summary: only when the designer asks */
async function sendCount(): Promise<void> {
  const version = selectionVersion;
  const isStale = () => version !== selectionVersion;
  try {
    const result = await readSelectionGroups(isStale);
    if (isStale()) return;
    if (result.kind === "too-big") {
      reply({ type: "selection-count", count: { kind: "too-big" } });
      return;
    }
    const groups = result.groups;
    const counts = groups.map((group) => group.screens.length);
    const takes = allocate(counts, settings.summaryScreens);
    const limit = maxGroups(settings.summaryScreens);
    const info: SelectionInfo = {
      groups: groups.map((group, index) => ({
        name: group.name,
        screens: group.screens.length,
        take: takes[index] ?? 0,
      })),
      screens: counts.reduce((sum, count) => sum + count, 0),
      taken: takes.reduce((sum, take) => sum + take, 0),
      tooMany: groups.length > limit,
      maxGroups: limit,
    };
    reply({ type: "selection-count", count: { kind: "counted", info } });
  } catch (error) {
    if (error instanceof StaleRead) return;
    console.error("Couldn't count the screens:", error);
    const details = error instanceof Error ? error.message : String(error);
    reply({ type: "selection-count", count: { kind: "failed", message: t.captureFailed(details) } });
  }
}

// Only a timer on the event itself: reading the canvas here would freeze Figma on a big selection
figma.on("selectionchange", onSelectionChange);
// Moved to another page — read the task text there
figma.on("currentpagechange", onSelectionChange);

async function exportSelection(): Promise<void> {
  const result = await readSelectionGroups();
  if (result.kind === "too-big") {
    reply({ type: "selection-error", message: t.selectionTooBig });
    return;
  }
  const groups = result.groups;
  if (groups.length === 0) {
    reply({ type: "selection-error", message: t.selectScreens });
    return;
  }
  const limit = maxGroups(settings.summaryScreens);
  if (groups.length > limit) {
    reply({
      type: "selection-error",
      message: t.tooManySelected(groups.length, limit, MIN_PER_GROUP),
    });
    return;
  }
  summaryAnchor = selectionBounds();
  const takes = allocate(groups.map((group) => group.screens.length), settings.summaryScreens);
  const exported = [];
  for (const [index, group] of groups.entries()) {
    reply({ type: "export-progress", current: index + 1, total: groups.length, name: group.name });
    const picked = evenly(group.screens.length, takes[index] ?? 0).map((at) => group.screens[at]!);
    const images: string[] = [];
    for (const screen of picked) {
      try {
        images.push(await exportScreen(screen));
      } catch (error) {
        console.warn(`Screen “${screen.name}” couldn't be exported:`, error);
      }
    }
    if (images.length > 0) exported.push({ name: group.name, images });
  }
  reply({ type: "selection-export", groups: exported });
}

figma.ui.onmessage = async (message: UiToCode) => {
  switch (message.type) {
    case "settings":
      settings = message.settings;
      setOutputLanguage(settings.outputLanguage);
      return;
    case "read-card":
      reply({ type: "selection", selection: selectionKind() });
      await sendCard(false);
      return;
    case "use-selection":
      await sendCard(true);
      return;
    case "count-selection":
      await sendCount();
      return;
    case "close":
      figma.closePlugin();
      return;
    case "resize":
      figma.ui.resize(message.width, message.height);
      return;
    case "export-selection":
      try {
        await exportSelection();
      } catch (error) {
        console.error(error);
        const details = error instanceof Error ? error.message : String(error);
        reply({ type: "selection-error", message: t.captureFailed(details) });
      }
      return;
    case "render-summary":
      try {
        const section = await renderSummary(message.summary, settings.fonts, summaryAnchor);
        figma.viewport.scrollAndZoomIntoView([section]);
        reply({ type: "summary-done" });
      } catch (error) {
        console.error(error);
        const details = error instanceof Error ? error.message : String(error);
        reply({ type: "summary-error", message: t.summaryFailed(details) });
      }
      return;
    case "render-flows":
      try {
        const { section, screens } = await renderFlows(message.flows, message.title);
        // Select the placed section — it can be summarized right away
        figma.currentPage.selection = [section];
        figma.viewport.scrollAndZoomIntoView([section]);
        reply({ type: "render-done", screens, sections: message.flows.length });
        // The placed section is selected and marked: the summary step offers it once the selection settles
        onSelectionChange();
      } catch (error) {
        console.error(error);
        const details = error instanceof Error ? error.message : String(error);
        reply({ type: "render-error", message: t.renderFailed(details) });
      }
  }
};
