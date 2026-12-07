import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DEFAULT_PLUGIN_SETTINGS } from "@benchmarker/shared";
import { App } from "./App";
import { requestSettings, sendSettings } from "./api";
import { setOutputLanguage } from "../i18n";
import "./app.css";

// Server settings first: sources, the task card, summary fonts and the output language depend on them
async function start(container: HTMLElement): Promise<void> {
  const loaded = await requestSettings();
  const settings = loaded ?? DEFAULT_PLUGIN_SETTINGS;
  setOutputLanguage(settings.outputLanguage);
  sendSettings(settings);
  createRoot(container).render(
    <StrictMode>
      <App settings={settings} serverDown={loaded === null} />
    </StrictMode>,
  );
}

const container = document.getElementById("root");
if (container) void start(container);
