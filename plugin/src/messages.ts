import type { FlowCard, PluginSettings, Summary } from "@benchmarker/shared";

// Messages between the UI (iframe) and the plugin main thread.

/** A flow for the canvas: steps already have images */
export interface RenderFlow extends Omit<FlowCard, "screens" | "id" | "priority"> {
  screens: { imageBase64: string; sourceUrl: string }[];
}

/** Screen groups in the canvas selection — for the summary */
export interface SelectionInfo {
  groups: { name: string; screens: number; take: number }[];
  screens: number;
  /** How many screens go to the model */
  taken: number;
  /** More groups than one summary can take */
  tooMany: boolean;
  /** How many groups one summary can take */
  maxGroups: number;
}

/** What is selected on the canvas, from a cheap check (no traversal of the tree) */
export type SelectionKind =
  | { kind: "none" }
  /** Only text layers */
  | { kind: "text" }
  /** Sections placed by the plugin: summarize them in one click */
  | { kind: "placed"; flows: number; screens: number }
  /** Anything else: screens are counted when the designer asks */
  | { kind: "other" };

/** Screens of the selection, counted on demand */
export type SelectionCount =
  | { kind: "counted"; info: SelectionInfo }
  /** Too many layers to count: select fewer flows */
  | { kind: "too-big" }
  | { kind: "failed"; message: string };

export type UiToCode =
  /** Server settings: they come first, before reading the card */
  | { type: "settings"; settings: PluginSettings }
  /** Read the task text on the current page: at start */
  | { type: "read-card" }
  /** “Use selection”: read the text of the selection even if it is large */
  | { type: "use-selection" }
  /** Count the screens of the selection for the summary */
  | { type: "count-selection" }
  /** Resize the plugin window: the card deck needs a bigger one */
  | { type: "resize"; width: number; height: number }
  /** “Close” on the last screen: close the plugin */
  | { type: "close" }
  /** Draw flows on the canvas */
  | { type: "render-flows"; flows: RenderFlow[]; /** Section name; defaults to the localized “Examples” */ title?: string }
  /** Export screen images of the selected groups for the summary */
  | { type: "export-selection" }
  /** Draw the summary to the right of the groups it was made from */
  | { type: "render-summary"; summary: Summary; groups: number; screens: number };

/** Where the task text came from, or why there is none */
export type CardInfo =
  /** Text of the selected frame or text layer */
  | { status: "selection"; text: string }
  /** Nothing selected (or no text in it): the text is entered manually */
  | { status: "none" }
  /** The selection is large: not read until the designer asks (“Use selection”) */
  | { status: "large" }
  /** The selection has too much text or is made of screens: not a task description */
  | { status: "unsuitable" }
  /** Task card search is on and the card was found */
  | { status: "found"; title: string; text: string }
  /** The card exists, but its requirements block is missing or empty */
  | { status: "no-essence"; title: string }
  /** Task card search is on, but there is no card in the selection or the section in view */
  | { status: "missing" }
  /** The card search took too long and was stopped */
  | { status: "timeout" };

export type CodeToUi =
  /** Sent at start, on selection change and on page change */
  | { type: "card"; card: CardInfo }
  /** The selection changed: what kind of thing is selected (a cheap check, no traversal) */
  | { type: "selection"; selection: SelectionKind }
  /** Answer to count-selection */
  | { type: "selection-count"; count: SelectionCount }
  | { type: "render-done"; /** How many screens were placed */ screens: number; sections: number }
  | { type: "render-error"; message: string }
  /** The screens of this group are being captured: “Reviewing … 3 of 11” */
  | { type: "export-progress"; current: number; total: number; name: string }
  | { type: "selection-export"; groups: { name: string; images: string[] }[] }
  | { type: "selection-error"; message: string }
  | { type: "summary-done" }
  | { type: "summary-error"; message: string };
