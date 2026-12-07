import { Hono } from "hono";
import type { PluginSettings } from "@benchmarker/shared";
import { config } from "../config";

export const settingsRoute = new Hono();

// Settings the plugin needs: it asks for them at start
settingsRoute.get("/settings", (c) =>
  c.json<PluginSettings>({
    outputLanguage: config.outputLanguage,
    scrn: config.sources.scrn,
    taskCard: config.taskCard,
    fonts: config.fonts,
    summaryScreens: config.summaryScreens,
  }),
);
