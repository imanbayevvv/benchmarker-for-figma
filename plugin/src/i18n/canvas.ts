// Texts the plugin writes on the canvas: section names, layer names, step captions.
// They follow outputLanguage from the server settings. The plugin UI itself is English only.
import type { OutputLanguage, Platform } from "@benchmarker/shared";

export interface CanvasTexts {
  platforms: Record<Platform, string>;
  stepsCount: (count: number) => string;
  step: (index: number) => string;
  /** Section, card and layer names */
  names: {
    flowsSection: string;
    summarySection: string;
    summaryCard: string;
    takeawaysCard: string;
    highlightsCard: string;
    heading: string;
    screens: string;
    screen: string;
    panel: string;
    glow: string;
    standards: string;
    standardsGrid: string;
    takeaways: string;
    highlights: string;
    number: string;
  };
}

export const CANVAS_TEXTS: Record<OutputLanguage, CanvasTexts> = {
  en: {
    platforms: { mobile: "Mobile app", desktop: "Desktop / web" },
    stepsCount: (count) => `steps: ${count}`,
    step: (index) => `Step ${index}`,
    names: {
      flowsSection: "Examples",
      summarySection: "Market summary",
      summaryCard: "Market\nsummary",
      takeawaysCard: "What to consider\nand adopt",
      highlightsCard: "Interesting finds",
      heading: "Heading",
      screens: "Screens",
      screen: "Screen",
      panel: "Panel",
      glow: "Glow",
      standards: "How the market solves it",
      standardsGrid: "Standards",
      takeaways: "Takeaways",
      highlights: "Highlights",
      number: "Number",
    },
  },
  ru: {
    platforms: { mobile: "Мобильное приложение", desktop: "Десктоп / веб" },
    stepsCount: (count) => `шагов: ${count}`,
    step: (index) => `Шаг ${index}`,
    names: {
      flowsSection: "Примеры",
      summarySection: "Резюме по рынку",
      summaryCard: "Резюме\nпо рынку",
      takeawaysCard: "Что учесть\nи взять себе",
      highlightsCard: "Интересные находки",
      heading: "Заголовок",
      screens: "Экраны",
      screen: "Экран",
      panel: "Панель",
      glow: "Свечение",
      standards: "Как рынок решает задачу",
      standardsGrid: "Стандарты",
      takeaways: "Что взять",
      highlights: "Находки",
      number: "Номер",
    },
  },
};

/** A live binding: after setOutputLanguage every module sees the new texts */
export let canvasText: CanvasTexts = CANVAS_TEXTS.en;

export function setOutputLanguage(language: OutputLanguage): void {
  canvasText = CANVAS_TEXTS[language];
}
