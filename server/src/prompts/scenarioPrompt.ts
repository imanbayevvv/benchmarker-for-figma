import type { Platform } from "@benchmarker/shared";
import { config } from "../config";
import type { Prompt } from "../llm";
import { priorityDomainHints } from "../priority";

const PLATFORM_NAMES: Record<Platform, string> = {
  mobile: "mobile app",
  desktop: "desktop / web",
};

/** Language of flow titles: the designer sees them */
const TITLE_LANGUAGE = {
  en: 'title — in English, as a user action, 2–6 words: "Assign a role to an employee".',
  ru: "title — in Russian, as a user action, 2–6 words: «Назначение роли сотруднику».",
} as const;

const SYSTEM = `You help a product designer run competitive research: how other products solved a similar task.
You get a business requirements document. Find the user flows in it. For each flow we then search
the catalogs (Mobbin, SCRN) for the same flows in other products — whole, step by step.

A flow is one user job from start to result: "Assign a role to an employee",
"Find a payment by document number". Don't confuse a flow with a single screen or a UI element.

scenarios — 1 to 3 flows. The first is the main one: the reason the task exists. Then other flows
that are explicitly in the requirements, by importance. Don't invent flows that aren't in the requirements.
If the task has one flow, return one.

${TITLE_LANGUAGE[config.outputLanguage]}

searchNames — 5–6 short English names used to search such flows in Mobbin. Mobbin labels flows
briefly, like a section or an action in the product UI: "View access controls", "Team", "Assigning a role",
"Edit permissions". Search finds them only by such short words; long descriptions miss.
So write the way different products might call it — in different words:
for "Configure menu section visibility by role" — "access controls", "role permissions", "team permissions",
"roles", "user access", "edit permissions".

Rules for searchNames:
- 1–4 words, plain UI words. Names must differ from each other, not repeat the same thing.
- No company, product or people names from the document and no names of other products: they confuse search.
- Don't write the platform (ios, web, mobile, desktop) or the product type (banking app): they hurt flow search.
- No evaluative words (modern, clean, beautiful).

taskIntent — one short English sentence about the task as a whole, without company or people names.`;

/** SCRN catalog vocabulary: screens there are found by tags, not by text. */
export interface ScrnHints {
  patterns: string[];
  categories: string[];
  /** SCRN flow types, in Russian: «Онбординг», «Денежные переводы» */
  flowTags: string[];
}

function scrnSection(hints: ScrnHints | null): string {
  if (!hints) {
    return "The SCRN catalog isn't used this time: scrnCategory and scrnPattern are always null, scrnWords and scrnFlowTags are empty lists.";
  }
  return `The second catalog is SCRN: mobile apps of CIS banks and services. It is searched by tags, not by text:
we find screens of the needed type and take the flows they appear in.

scrnFlowTags — 1–3 flow types from the SCRN vocabulary, exactly as in the list. SCRN tags flows by type itself
(T-Bank's «О новой версии» has the type «Онбординг»), so this is the main way to find the right flows.
Take types that are directly about this flow; don't pick "roughly similar" ones.
SCRN flow types: ${hints.flowTags.join(" | ")}

scrnWords — in addition to the types: 3–6 short Russian words or word pairs used to search such flows in SCRN.
Flows there are titled in Russian, like menu items in the app («Т-Банк → Первый запуск», «Т-Банк → Перевод»,
«СберБанк Онлайн → Запрет на совместный доступ»), and search matches an exact part of a word in the title, no synonyms.
So write the words Russian apps themselves use for this process, not designers' terms, and use word stems:
- onboarding → «первый запуск», «новой версии», «знакомств», «обучени», «подсказк»;
- role settings → «роль», «доступ», «права», «сотрудник»;
- transfers → «перевод», «платеж», «платёж».
Professional words («онбординг», «флоу», «кейс») almost never appear in flow titles — don't write them.
No product names.

scrnPattern — for each flow, one screen type from the list, the most typical for this flow.
It is a fallback if nothing is found by words.
Write it exactly as in the list. If nothing fits — null, don't pick "roughly similar".
SCRN screen types: ${hints.patterns.join(" | ")}

scrnCategory — one app category from the list that the task's product belongs to (for fintech — Finance).
Write it exactly as in the list. If unclear — null.
SCRN categories: ${hints.categories.join(" | ")}`;
}

function prioritySection(): string {
  return `priorityDomain — the task topic the server uses to decide which products' flows matter more and go first.
Pick one topic from the list if the task is clearly about it. Write only the id. If the task is about something else
(e.g. a notes or fitness app) or it's unclear — null. Don't pick a "roughly similar" topic.
Topics:
${priorityDomainHints().join("\n")}`;
}

export function buildScenarioPrompt(requirements: string, platforms: Platform[], scrn: ScrnHints | null): Prompt {
  const platformText = platforms.map((platform) => PLATFORM_NAMES[platform]).join(", ");
  return {
    system: `${SYSTEM}\n\n${scrnSection(scrn)}\n\n${prioritySection()}`,
    user: `Task platform: ${platformText}.\n\nRequirements document:\n\n<requirements>\n${requirements}\n</requirements>\n\nFind the task flows.`,
  };
}
