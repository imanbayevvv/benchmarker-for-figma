// Where the task text comes from: the selection by default, a task card if it is enabled in the settings.
import type { TaskCardSettings } from "@benchmarker/shared";
import type { CardInfo } from "../messages";
import { cardText, cardTitle, findTaskCard } from "./readTaskCard";
import { readSelectionText, type ReadOptions, type SelectionText } from "./readSelectionText";

export async function readTask(settings: TaskCardSettings, options: ReadOptions): Promise<CardInfo> {
  // “Use selection”: the designer wants the text of the selection itself
  if (!settings.enabled || options.force) return fromSelection(await readSelectionText(options));

  const search = await findTaskCard(settings, options.isStale);
  if (search.kind === "card") {
    const title = cardTitle(search.card, settings);
    const text = cardText(search.card, settings);
    return text ? { status: "found", title, text } : { status: "no-essence", title };
  }
  // No card around: a selected frame or text layer still works
  const selected = await readSelectionText(options);
  if (selected.kind === "text" || selected.kind === "large") return fromSelection(selected);
  return { status: search.kind === "timeout" ? "timeout" : "missing" };
}

function fromSelection(selected: SelectionText): CardInfo {
  switch (selected.kind) {
    case "text":
      return { status: "selection", text: selected.text };
    case "empty":
      return { status: "none" };
    case "large":
    case "timeout":
      return { status: "large" };
    case "unsuitable":
      return { status: "unsuitable" };
  }
}
