# Benchmarker for Figma

<!-- Demo: put a GIF or screenshot at docs/demo.gif and uncomment the line below.
<p align="center"><img src="docs/demo.gif" alt="Benchmarker for Figma: from requirements to a deck of similar flows and a market summary on the canvas" width="800"></p>
-->

Benchmarker is a plugin for Figma that helps with competitive research. It reads your task requirements, finds how other products solve the
same user flow in reference libraries — [Mobbin](https://mobbin.com) by default — lets you pick the flows you like,
places them on the canvas and writes a short market summary. You can connect other sources too: see
[Sources](#sources).

Everything runs on your own computer: a small local server talks to the model and to the screen catalogs,
the plugin only talks to that server.

## What it does

- **By task.** Select a frame or a text layer with the task (or paste the requirements). The model finds
  1–3 user flows in the text and suggests search words. You get a deck of similar flows from other products:
  “Like” or “Noooooo” (skip). Picked flows go to a new section on the canvas, each flow as a row of steps.
- **Market summary.** Select the section the plugin placed and open the plugin — it asks “Review these screens?” right away — or select
  any sections with screens and click “Summarize selected screens…” under the search button (the plugin then counts
  the screens and shows how many go to the model). You get a summary: how the market solves the task, what to take
  into your design, and interesting finds.

## What you need

- **Figma desktop app.** Development plugins don't run in the browser.
- **Node.js 20.12 or newer.**
- **A paid Anthropic API key.** The plugin calls the Claude API through the official SDK, billed per use
  from your [Anthropic Console](https://console.anthropic.com) account. A Claude.ai subscription
  (Pro, Max, Team) **does not work** here.
- **A paid Mobbin plan (Pro, Team or Enterprise).** Mobbin is the default source. Its MCP server is available
  on paid plans only — the free plan doesn't work. Limit: 60 requests per minute per user. Sign-in is in the
  browser (OAuth), no API key needed.
- **SCRN — optional.** An example of a second source: mobile apps of the CIS market. Off by default.

Limitations:

- Mobile search is **iOS only** (Mobbin's iOS catalog; SCRN screens are mobile too). Desktop means Mobbin web.
- SCRN has mobile apps only.

## What it costs

The model runs only in two places: finding the task flows and writing the summary. Search in Mobbin/SCRN and
placing screens on the canvas don't use the model. With the default model (Claude Sonnet 5.5, $2 per million
input tokens and $10 per million output tokens):

| Step | Approximate cost |
| --- | --- |
| Find task flows (one requirements text) | $0.02–0.05 |
| Market summary (60 screens, the default limit) | $0.20–0.25 |
| **A typical full run** | **about $0.25–0.30** |

Most of the summary cost is the screenshots. Fewer screens (`summaryScreens` in the config) make it cheaper.
Prices change — check [Anthropic pricing](https://www.anthropic.com/pricing). Mobbin and SCRN have their own plans.

## Install

```sh
git clone https://github.com/imanbayevvv/benchmarker-for-figma.git
cd benchmarker-for-figma
npm install
cp server/.env.example server/.env
```

Open `server/.env` and set `ANTHROPIC_API_KEY=...`.

Start the server and the plugin build (keep this terminal open while you work):

```sh
npm run dev
```

In the Figma desktop app: **Plugins → Development → Import plugin from manifest…** and pick
`plugin/manifest.json`. Then run **Plugins → Development → Benchmarker for Figma**.

The first search opens the Mobbin sign-in page in your browser. Sign in once and run the search again.
Access is saved to `server/.mobbin-auth.json` (and `server/.scrn-auth.json` for SCRN). These files and `.env`
are in `.gitignore` — never commit them.

## Sources

- **Mobbin** — the default source: iOS and web flows.
- **SCRN** — an example of a second source: mobile apps of the CIS market. Off by default; turn it on with
  `"sources": { "scrn": true }` in `server/config.json`. Its flow titles and tags are in Russian.

### Mobbin AI credits

Mobbin's AI features run on credits. On the Pro plan you get 300 AI credits per month (that is 60 Deep Search
searches), and during the beta there are no extra charges. These are Mobbin's plan terms, not something the plugin
controls, so check [Mobbin pricing](https://mobbin.com/pricing) for the current numbers.

What the plugin uses:

- It calls only Mobbin's `search_flows` tool. That tool has no Deep mode, so the plugin does not spend
  Deep Search searches. In our check, a flow search response carried no AI usage notice.
- It does not call `search_screens` — the tool that has the `standard` and `deep` modes.
- One search makes up to `mobbinQueries × mobbinPages` `search_flows` calls per platform: up to 18 for mobile and up to 18
  for desktop with the defaults (36 in total). The limit to watch is 60 requests per minute, not credits; the server keeps under it (see Limits).

You can add any reference library that offers an MCP server or an API. For example, Refero, Nicelydone,
Made Good Designs or Awwwards also offer MCP servers. They are not connected here and may need their own
adapter — see below.

### Add your own source

A source is a small piece of server code. Right now it is added in code, not in the config.

**What a source returns.** For a search, a list of flows. Each flow becomes a card in the deck
(`FlowCard` in `shared/src/api.ts`):

| Field | What it is |
| --- | --- |
| `id` | Unique id, prefixed with the source id: `mysource:123` |
| `source` | The source id |
| `app` | Product name — used for priority products and grouping |
| `name` | Flow name, as the source calls it |
| `url` | Link to the flow on the source's site |
| `platform` | `mobile` or `desktop` |
| `priority` | `priorityTier(domain, app)` from `server/src/priority.ts` |
| `screens` | Steps in order: `{ imageUrl, sourceUrl }`. Images must be https jpg or png (Figma can't insert webp), up to 4096 px |

The source gets what the model already prepares for Mobbin: `scenario.searchNames` (5–6 short English names
of the flow) and `taskIntent` (one sentence about the task). Prompts don't need to change.

**Files to use as a model:**

- `server/src/mobbin/client.ts` — an MCP source with browser sign-in (`McpService`). For an API with a key,
  read the key from `server/.env` instead.
- `server/src/flows.ts` — `searchMobbin` and `mobbinCard`: from search results to cards, and how all sources
  run together.
- `server/src/benchmark.ts` — sign-in services (`SCREEN_SERVICES`), allowed image hosts (`IMAGE_HOSTS`),
  the sign-in check before the model runs.
- `shared/src/benchmark.ts` — source ids and labels (`SCREEN_SOURCES`, `SEARCH_SOURCES`, `SCREEN_SOURCE_LABELS`).
- `server/src/config/schema.ts`, `server/config.default.json`, `server/src/routes/settings.ts`,
  `plugin/src/ui/App.tsx` — how SCRN is turned on and shown as a checkbox. Copy that for your source.

**A prompt for Claude Code.** Open the project folder in [Claude Code](https://claude.com/claude-code) and paste
this, with your source's details filled in:

```text
Add a new reference source to this project: <NAME>.
Access: <an MCP server at URL with browser sign-in | an HTTP API with an API key>. Docs: <URL>.

Read ARCHITECTURE.md and the "Add your own source" section of README.md first.
Follow how Mobbin is wired: server/src/mobbin/client.ts, searchMobbin and mobbinCard in server/src/flows.ts,
server/src/benchmark.ts.

Requirements:
- Search with what the model already returns: scenario.searchNames and taskIntent.
  Don't change the prompts or the Zod schemas the model fills.
- Return FlowCard objects (shared/src/api.ts): id prefixed with the source id, app, name, url, platform,
  priority via priorityTier(), screens with https jpg/png imageUrl and sourceUrl.
- Add the source id to SCREEN_SOURCES, SEARCH_SOURCES and SCREEN_SOURCE_LABELS (shared/src/benchmark.ts)
  and its image host to IMAGE_HOSTS (server/src/benchmark.ts).
- Add an on/off switch like sources.scrn: server/src/config/schema.ts, server/config.default.json (off by default),
  GET /settings, and a checkbox in plugin/src/ui/App.tsx.
- Keys and tokens only in server/.env or a git-ignored server/.<source>-auth.json. The plugin talks only to
  localhost:3001.
- If the source fails, the others keep working (like safely() in server/src/flows.ts).
- User-facing texts (errors, notices, UI) go to server/src/i18n and plugin/src/i18n, in English only. Names and captions on
  the canvas are in plugin/src/i18n/canvas.ts, in English and Russian, chosen by `outputLanguage`.

Show me a short plan before writing code. When done, run npm run build.
```

## Configuration

Defaults live in `server/config.default.json`. To change something, create `server/config.json` with only the keys
you want to override (it is ignored by git), then restart `npm run dev`. The server checks the file at start and
tells you what's wrong.

```json
{
  "outputLanguage": "en",
  "sources": { "scrn": true },
  "fonts": { "heading": "Inter", "text": "Inter" },
  "summaryScreens": 40
}
```

| Key | What it does |
| --- | --- |
| `outputLanguage` | `en` (default) or `ru`: the language of the model's answers (scenario titles, summary), names and captions on the canvas, and SCRN flow names. The plugin UI, errors and sign-in pages are always English. The old name `language` still works and is read as `outputLanguage`. |
| `model`, `effort` | Claude model and effort level. Default: `claude-sonnet-5-5`, `medium`. |
| `sources.scrn` | Turn SCRN on (`true`) or off (`false`, default). |
| `taskCard` | Optional: read requirements from a task card component. Off by default (`enabled: false`). See below. |
| `fonts` | Font families for the summary on the canvas. Missing fonts fall back to Inter. |
| `summaryScreens` | How many screens in total go to the model for a summary (2–100). |
| `limits` | Search breadth: how many flows per product, pages per query, parallel requests and so on. See below. |
| `tiers` / `tiersFile` | Priority products by topic — they go first in the deck. See below. |

### Task: from the selection (default) and the task card (optional)

By default the plugin takes the task from the selection. Select a frame or a text layer — it reads all text inside, top
to bottom, and puts it in the Requirements field. You can edit the text. If nothing is selected, the field stays empty:
paste the description by hand. The plugin never searches the whole page.

The text is filled in on its own only for a small selection: text layers, or a frame with a few dozen layers in its
first two levels. A section, a flow of screens or many frames is not read — the hint says “Selection is large — select
the task text or frame”, and **Use selection** reads it anyway. Either way the read stops at 300 text layers,
20,000 characters, more than one picture or about one second; then the selection is treated as not a task. The
plugin waits until the selection has been still for 0.3 seconds before reading, so dragging a selection box over a
big page doesn't slow Figma down.

**Task card — optional.** If your team keeps requirements in a Figma component, the plugin can find it and read the
text from fixed places inside it. Turn it on in `server/config.json`:

```json
"taskCard": {
  "enabled": true,
  "componentName": "Task card",
  "textPath": ["Body", "Requirements", "Text"],
  "textHeading": "Requirements",
  "titlePath": ["Header", "Title"],
  "skipLinesContaining": ["TBD"]
}
```

- `enabled` — `false` by default.
- `componentName` — the name of the component (or layer) of the card.
- `textPath` — layer names from the card down to the requirements text.
- `textHeading` — fallback: a text layer next to a heading that starts with these words; `null` to skip.
- `titlePath` — layer names down to the task title, shown in the plugin.
- `skipLinesContaining` — lines with these words (template placeholders) are skipped.

Where it looks, so a big file never hangs the plugin:

1. Around the selection: the selected layer and its parents (so a text inside the card works).
2. Inside the selected layers. If nothing is selected — inside the section in the middle of your view.
3. It stops at the first card, and gives up after about 1 second or 5,000 layers. Then you get a hint to select
   the card itself or paste the text.

It does not look inside component instances, except to check which component they are. If there is no card in that
scope, the plugin falls back to the selection text.

### Priority products (tier list)

For each topic you can list the main and important products: when they appear in search results, they go first.
The model picks the topic from the requirements. The default list is neutral and international (banking, investing,
maps, delivery, e-commerce, mobility, travel). Each product is a list of names it can have in the catalogs.

The format: topics, each with a label for the model and two levels of products. Each product is a list of its names,
because catalogs spell them differently:

```json
"tiers": {
  "domains": {
    "food_delivery": {
      "label": "Food and grocery delivery",
      "main": [["Uber Eats"], ["DoorDash"]],
      "important": [["Wolt"], ["Glovo"], ["Deliveroo"]]
    }
  },
  "regions": []
}
```

- `label` — what the topic is about; the model reads it to pick the topic.
- `main` — always first when they are in the results. `important` — right after them. Others follow by similarity.
- `regions` — SCRN only: groups of products by country, the first group goes first. Leave `[]` if you don't need it.

`tiers` in `config.json` replaces the default list entirely. To keep a long list separately, put it in a file and
point to it: `"tiersFile": "my-tiers.json"` (the path is relative to the `server` folder).
`server/tiers.example.json` is the author's setup with a CIS fintech focus — a working example.

### Limits

`limits` in `config.json` can list only the fields you change; the rest keep their defaults:

```json
"limits": { "flowsPerProduct": 3, "mobbinQueries": 4 }
```

| Field | Default | What it does |
| --- | --- | --- |
| `flowsPerProduct` | 5 | Flows of one product shown in a row in the deck |
| `flowScreens` | 10 | Steps of a flow shown in the deck |
| `mobbinQueries` | 6 | Short flow names sent to Mobbin per search |
| `mobbinPages` | 3 | Pages of Mobbin results per name |
| `scrnFlowTags` | 3 | SCRN flow types searched |
| `scrnTagPages` | 2 | Pages of flows per SCRN flow type (90 each) |
| `scrnWords` | 6 | Russian words searched in SCRN flow titles |
| `scrnWordPages` | 3 | Pages of SCRN results per word |
| `scrnProducts` | 24 | SCRN products taken into the deck |
| `scrnFlowsToOpen` | 48 | SCRN flows opened per search (SCRN limits the request rate) |
| `scrnFallbackApps` | 30 | Fallback: apps of the category checked by screen type |
| `scrnScreensPerApp` | 3 | Screens of the needed type requested per app in the fallback |
| `scrnParallelRequests` | 3 | SCRN requests at the same time |
| `downloadsAtOnce` | 8 | Images downloaded at the same time |

One search makes up to `mobbinQueries × mobbinPages` Mobbin requests per platform (36 for mobile and desktop with
the defaults).

Mobbin allows 60 requests per minute. The server sends at most 55 a minute and queues the rest, so a second search
right after a big one just waits (up to about a minute). If Mobbin still answers "too many requests", the server waits
as long as Mobbin asks (`Retry-After`) and tries again. If it still fails, the deck keeps what was found and shows a
notice: "Mobbin rate limit reached. Results may be incomplete. Try again in a minute."

## Privacy and security

- The server listens on `127.0.0.1:3001` only: other devices in your network can't use it or your key.
- Keys and sign-in tokens stay in the `server` folder; the plugin has no secrets.
- The server accepts requests with the `null` origin (that's how Figma plugins send them). A sandboxed local web page
  could send them too. Stop `npm run dev` when you don't use the plugin.
- Sign-in uses OAuth with a one-time `state` check.

## Notes

- Not affiliated with or endorsed by Figma, Mobbin or SCRN. Screens belong to their owners: use them for research
  and follow the terms of each service.
- How the code is organized: [ARCHITECTURE.md](ARCHITECTURE.md).
- License: [MIT](LICENSE).

## По-русски

Плагин для Figma: по тексту требований находит похожие сценарии других продуктов в Mobbin (и, если включить,
в SCRN), даёт выбрать нужные, ставит их на холст и пишет короткое резюме по рынку.

- Нужен **платный ключ Anthropic API** (оплата по факту в Anthropic Console). Подписка Claude.ai не подходит.
- Нужен **платный Mobbin (Pro, Team или Enterprise)**: MCP на бесплатном плане не работает. Вход через браузер, ключ не нужен.
- SCRN — пример второго источника (мобильные приложения рынка СНГ), выключен по умолчанию:
  `"sources": { "scrn": true }` в `server/config.json`. Свой источник — раздел [Add your own source](#add-your-own-source).
- Мобильный поиск — **только iOS**.
- Один прогон (сценарии + резюме по 60 экранам) стоит примерно **$0,25–0,30**.
- Интерфейс плагина, ошибки и страницы входа — только на английском. Язык ответов модели (названия сценариев,
  резюме), подписей на холсте и названий сценариев SCRN выбирается так: `"outputLanguage": "ru"` в `server/config.json`.

Установка — как в разделе [Install](#install): `npm install`, ключ в `server/.env`, `npm run dev`,
в Figma — Plugins → Development → Import plugin from manifest… → `plugin/manifest.json`.
