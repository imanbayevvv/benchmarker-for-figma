# Architecture

```
/plugin   Plugin for Figma: TypeScript, UI on React + Vite
/server   Node.js + TypeScript + Hono, listens on 127.0.0.1:3001
/shared   Zod schemas and types shared by plugin and server
```

npm workspaces; `npm run dev` runs the server (`tsx watch`) and the plugin build (`vite build --watch`) together.

## Rules

1. **The model returns data only.** Claude answers with JSON validated by a Zod schema from `/shared`.
   All drawing on the canvas is deterministic plugin code. The model never writes Figma code.
2. **One way to the model:** `server/src/llm.ts`, `generate(prompt, schema)`. On a schema error — one retry,
   then a clear error in the UI.
3. **One way to requirements:** `server/src/requirements.ts`, `getRequirements(input)`.
4. **One way to screens:** `server/src/benchmark.ts`. The rest of the code doesn't know where screens come from.
   A new source plugs in there.
5. **No secrets in `/plugin`.** `ANTHROPIC_API_KEY` lives in `server/.env`; sign-in tokens in
   `server/.mobbin-auth.json` and `server/.scrn-auth.json`. All are git-ignored.
6. **The plugin only talks to `http://localhost:3001`.** The server downloads images and returns them as base64.
7. **Settings in one place:** `server/config.default.json` + optional `server/config.json`
   (`server/src/config/`). The plugin gets its part from `GET /settings`.

## Request flow

```
Plugin UI ──POST /plan──────▶ server: requirements → model → 1–3 flows + search words
          ──POST /search────▶ server: Mobbin (+ SCRN) → deck of similar flows
          ──POST /images────▶ server: downloads step images → base64
          ── postMessage ───▶ plugin main thread: draws sections on the canvas
          ──POST /summary───▶ server: screenshots of the selection → model → market summary
```

Network requests are made by the UI iframe; the plugin main thread (`code.ts`) works with the canvas.
They exchange messages (`plugin/src/messages.ts`).

## Where things are

Shared

- `shared/src/benchmark.ts` — platforms, sources, scenario schema (model output), flow cards.
- `shared/src/api.ts` — contracts of `/plan`, `/search`, `/images` and the error format.
- `shared/src/summary.ts`, `shared/src/settings.ts` — summary, plugin settings.

Server

- `server/src/index.ts` — routes, CORS for the `null` origin, error handler.
- `server/src/config/` — config schema and loading.
- `server/src/i18n/` — server messages (English only).
- `server/src/prompts/` — prompts for flows (`scenarioPrompt.ts`) and the summary (`summaryPrompt.ts`).
  Prompts are in English; the output language follows `outputLanguage`.
- `server/src/benchmark.ts` — entry to sources; `flows.ts` — search for similar flows.
- `server/src/priority.ts` — priority products by topic (tier list from the config).
- `server/src/mcp/` — MCP connection and browser OAuth (PKCE + one-time `state`).
- `server/src/mobbin/client.ts`, `server/src/scrn/client.ts` — calls to each service.
- `server/src/routes/` — HTTP routes, including the sign-in callback pages.

Plugin

- `plugin/src/code.ts` — main thread: task text, selection, drawing.
- `plugin/src/read/` — task text (selection by default, optional task card search with limits), selected groups and their images, screen budget for the summary. Reading the canvas never happens inside the `selectionchange` handler: it waits 0.3 s of calm, a quick check decides whether the selection is small enough to read, long reads go in portions within a ~1 s budget (`budget.ts`) and stop when the selection changes again. Screens for the summary are counted only on demand; sections placed by the plugin carry a plugin-data mark (`plugin/src/marker.ts`) with the number of flows and screens, so selecting one costs a single read per layer.
- `plugin/src/render/` — flows and summary on the canvas, sections, fonts.
- `plugin/src/ui/` — React UI, one screen per file: `Home` (task form), `ScenarioPicker`, `Deck`, `Liked`, `Busy` (waiting and progress), `SummarySteps` (the questions around the summary), `Notices` (errors and notices as alerts). `layout.tsx` is the shared screen frame: the content scrolls, the action buttons stay pinned to the bottom. The window is 560×640, and 880×720 for the deck and the liked list.
- `plugin/src/components/ui/` — shadcn/ui components (style `radix-luma`, preset in `plugin/components.json`), only the ones the UI uses. `plugin/src/lib/utils.ts` is their `cn` helper.
- `plugin/src/ui/app.css` — Tailwind v4 and the theme. The UI is still one HTML file: Vite inlines the script, the styles and the fonts (Inter, Oxanium for headings) into `dist/index.html`. Light and dark follow Figma: `themeColors: true` makes Figma put `figma-light` or `figma-dark` on `<html>`, and the tokens and the `dark:` variant listen to that class.
- `plugin/src/i18n/` — UI texts (English only) and canvas texts (`canvas.ts`, English and Russian by `outputLanguage`).

## Screen sources

**Mobbin** — official MCP `https://api.mobbin.com/mcp`. Mobile = `ios`, desktop = `web`.
Flows are searched by short English names the model suggests.

**SCRN** — MCP `https://scrn.gallery/mcp`, mobile only, optional. Text search there matches app names and
Russian flow titles, so the model suggests Russian words and picks SCRN tags (flow type, screen type, app category)
from the vocabulary the server loads from SCRN. Images: `https://scrn.gallery/cdn/{original}.jpg`.

Sign-in to both is OAuth in the browser, once: the server opens the page, the service returns to
`localhost:3001/<service>/callback`.

## Figma Plugin API gotchas

- `await figma.loadFontAsync(...)` before changing text.
- Manifest: `"documentAccess": "dynamic-page"`, `allowedDomains: ["none"]`, `devAllowedDomains: ["http://localhost:3001"]`.
- Figma rejects images larger than 4096 px — such screens are skipped.
- New sections go to the right of everything on the page; the summary goes to the right of the selected groups.
