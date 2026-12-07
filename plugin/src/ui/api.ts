// Requests from the plugin UI to the server and to the plugin main thread.
import {
  ErrorResponseSchema,
  ImagesResponseSchema,
  PlanResponseSchema,
  PluginSettingsSchema,
  type PluginSettings,
  SearchResponseSchema,
  SERVER_URL,
  SummaryResponseSchema,
  type Summary,
  type SummaryRequest,
  type PlanRequest,
  type PlanResponse,
  type SearchRequest,
  type SearchResponse,
} from "@benchmarker/shared";
import { t } from "../i18n";
import type { z } from "zod";
import type { CardInfo, CodeToUi, RenderFlow, SelectionCount, SelectionKind, UiToCode } from "../messages";

/** Server error. authUrl — sign-in page link if a third-party service needs a sign-in. */
export class ServerError extends Error {
  constructor(
    message: string,
    readonly authUrl?: string,
  ) {
    super(message);
  }
}

/** Server settings; null — the server isn't running or answered something else */
export async function requestSettings(): Promise<PluginSettings | null> {
  try {
    const response = await fetch(`${SERVER_URL}/settings`);
    const parsed = PluginSettingsSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Passes the settings to the plugin main thread: before reading the card and the selection */
export function sendSettings(settings: PluginSettings): void {
  toCode({ type: "settings", settings });
}

export function requestPlan(request: PlanRequest): Promise<PlanResponse> {
  return postToServer("/plan", request, PlanResponseSchema);
}

export async function requestSummary(request: SummaryRequest): Promise<Summary> {
  const result = await postToServer("/summary", request, SummaryResponseSchema);
  return result.summary;
}

export function requestSearch(request: SearchRequest): Promise<SearchResponse> {
  return postToServer("/search", request, SearchResponseSchema);
}

/** Step images as base64 by card URLs; null — failed to download */
export async function requestImages(urls: string[]): Promise<(string | null)[]> {
  const result = await postToServer("/images", { urls }, ImagesResponseSchema);
  return result.images;
}

async function postToServer<T>(path: string, request: unknown, schema: z.ZodType<T>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${SERVER_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
  } catch {
    throw new ServerError(
      t.serverUnreachable,
    );
  }

  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(json);
    if (error.success) throw new ServerError(error.data.error, error.data.authUrl);
    throw new ServerError(t.serverStatus(response.status));
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ServerError(t.serverBadFormat);
  }
  return parsed.data;
}

function toCode(message: UiToCode): void {
  parent.postMessage({ pluginMessage: message }, "*");
}

/** Plugin window size: regular for the form, large for the card deck */
export function closePlugin(): void {
  toCode({ type: "close" });
}

export function resizeWindow(width: number, height: number): void {
  toCode({ type: "resize", width, height });
}

/** Passes flows to the plugin main thread and waits for how many screens were placed. */
export function renderFlowsInFigma(
  flows: RenderFlow[],
  title?: string,
): Promise<{ screens: number; sections: number }> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<{ pluginMessage?: CodeToUi }>) => {
      const message = event.data.pluginMessage;
      if (message?.type !== "render-done" && message?.type !== "render-error") return;
      window.removeEventListener("message", onMessage);
      if (message.type === "render-done") resolve({ screens: message.screens, sections: message.sections });
      else reject(new Error(message.message));
    };
    window.addEventListener("message", onMessage);
    toCode({ type: "render-flows", flows, title });
  });
}

/** Which group is being captured now */
export interface ExportProgress {
  current: number;
  total: number;
  name: string;
}

/** Asks the main thread to export screen images of the selected groups; onProgress is called for each group */
export function exportSelection(onProgress?: (progress: ExportProgress) => void): Promise<{ name: string; images: string[] }[]> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<{ pluginMessage?: CodeToUi }>) => {
      const message = event.data.pluginMessage;
      if (message?.type === "export-progress") {
        onProgress?.({ current: message.current, total: message.total, name: message.name });
        return;
      }
      if (message?.type !== "selection-export" && message?.type !== "selection-error") return;
      window.removeEventListener("message", onMessage);
      if (message.type === "selection-export") resolve(message.groups);
      else reject(new Error(message.message));
    };
    window.addEventListener("message", onMessage);
    toCode({ type: "export-selection" });
  });
}

/** Places the summary on the canvas to the right of the groups it was made from */
export function renderSummaryInFigma(summary: Summary, groups: number, screens: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<{ pluginMessage?: CodeToUi }>) => {
      const message = event.data.pluginMessage;
      if (message?.type !== "summary-done" && message?.type !== "summary-error") return;
      window.removeEventListener("message", onMessage);
      if (message.type === "summary-done") resolve();
      else reject(new Error(message.message));
    };
    window.addEventListener("message", onMessage);
    toCode({ type: "render-summary", summary, groups, screens });
  });
}

/**
 * Subscribes to the canvas selection: what kind of thing is selected (on every change, a cheap check)
 * and the screen count for the summary (only when asked). Returns an unsubscribe function.
 */
export function watchSelection(
  onSelection: (selection: SelectionKind) => void,
  onCount: (count: SelectionCount) => void,
): () => void {
  const onMessage = (event: MessageEvent<{ pluginMessage?: CodeToUi }>) => {
    const message = event.data.pluginMessage;
    if (message?.type === "selection") onSelection(message.selection);
    if (message?.type === "selection-count") onCount(message.count);
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}

/** Asks to count the screens of the selection; the answer comes to watchSelection */
export function countSelection(): void {
  toCode({ type: "count-selection" });
}

/** “Use selection”: read the task text of the selection even if it is large; the answer comes to watchTaskCard */
export function readLargeSelection(): void {
  toCode({ type: "use-selection" });
}

/**
 * Subscribes to the task text (selection, or the task card if enabled): asks to read it right away
 * and then gets updates on selection or page change. Returns an unsubscribe function.
 */
export function watchTaskCard(onCard: (card: CardInfo) => void): () => void {
  const onMessage = (event: MessageEvent<{ pluginMessage?: CodeToUi }>) => {
    const message = event.data.pluginMessage;
    if (message?.type === "card") onCard(message.card);
  };
  window.addEventListener("message", onMessage);
  toCode({ type: "read-card" });
  return () => window.removeEventListener("message", onMessage);
}
