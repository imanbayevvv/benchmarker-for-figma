// The only place that knows where flows and screens come from.
// Sources: Mobbin (mobile and web) and SCRN (mobile only, CIS banks and services).
// A new source plugs in here.
// Live search for the task, nothing is stored.

import { config } from "./config";
import { downloadImage, inBatches } from "./download";
import { UserFacingError } from "./errors";
import { t } from "./i18n";
import type { McpService } from "./mcp/connection";
import { mobbin } from "./mobbin/client";
import type { ScrnHints } from "./prompts/scenarioPrompt";
import { getScrnVocabulary, scrn, type ScrnVocabulary } from "./scrn/client";
import type { Platform, SearchSource } from "@benchmarker/shared";

export { findFlowCards } from "./flows";

/** All services with browser sign-in: the server sets their return address after sign-in. */
export const SCREEN_SERVICES: McpService[] = [mobbin, scrn];

/** How many images to download at once: sources don't like dozens of requests at a time */
const DOWNLOADS_AT_ONCE = config.limits.downloadsAtOnce;
/** Images are downloaded only from the sources' sites */
const IMAGE_HOSTS = ["mobbin.com", "scrn.gallery"];

/** What is known about the sources before calling the model */
export interface BenchmarkSources {
  /** Whether to search Mobbin — the designer can turn it off */
  mobbin: boolean;
  /** SCRN vocabulary; null — SCRN isn't used this time */
  scrn: ScrnVocabulary | null;
  /** Prompt hints: what the model chooses from */
  scrnHints: ScrnHints | null;
  notices: string[];
}

/**
 * Checks sign-in to the chosen sources before spending money on the model,
 * and loads the SCRN tag vocabulary the model chooses from.
 * SCRN has mobile apps only: it doesn't take part in a desktop-only search.
 */
export async function prepareBenchmarkSources(
  platforms: Platform[],
  chosen: SearchSource[],
): Promise<BenchmarkSources> {
  const useMobbin = chosen.includes("mobbin");
  // SCRN is an extra source: it takes part only if enabled in the server settings
  const wantsScrn = config.sources.scrn && chosen.includes("scrn");
  if (!useMobbin && !wantsScrn) {
    throw new UserFacingError(t.noSourceEnabled, 400);
  }
  if (!useMobbin && wantsScrn && !platforms.includes("mobile")) {
    throw new UserFacingError(t.scrnMobileOnly, 400);
  }
  if (useMobbin) await mobbin.ensureReady();
  const notices: string[] = [];
  if (wantsScrn && platforms.includes("desktop")) {
    notices.push(
      useMobbin
        ? t.scrnDesktopViaMobbin
        : t.noDesktopSource,
    );
  }
  const vocabulary = wantsScrn ? await prepareScrn(platforms, notices) : null;
  return {
    mobbin: useMobbin,
    scrn: vocabulary,
    scrnHints: vocabulary
      ? {
          patterns: vocabulary.patterns.map((tag) => tag.name_en),
          categories: vocabulary.categories.map((tag) => tag.name_en),
          flowTags: vocabulary.flowTags.map((tag) => tag.name_ru),
        }
      : null,
    notices,
  };
}

async function prepareScrn(platforms: Platform[], notices: string[]): Promise<ScrnVocabulary | null> {
  if (!platforms.includes("mobile")) return null;
  await scrn.ensureReady();
  try {
    return await getScrnVocabulary();
  } catch (error) {
    if (error instanceof UserFacingError) throw error;
    console.warn("Couldn't get the SCRN vocabulary, searching without it:", error);
    notices.push(t.scrnUnavailable);
    return null;
  }
}

/** Step images as base64 by URLs from the found flows; null — failed to download */
export function downloadImages(urls: string[]): Promise<(string | null)[]> {
  return inBatches(urls, DOWNLOADS_AT_ONCE, (url) =>
    isSourceImage(url) ? downloadImage(url, url) : Promise.resolve(null),
  );
}

function isSourceImage(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && IMAGE_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}
