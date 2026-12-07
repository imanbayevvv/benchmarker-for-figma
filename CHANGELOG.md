# Changelog

## 1.0.0 — 2026-12-07

First public release.

- **By task.** Select a frame or a text layer with the task (or paste the requirements). The model finds 1–3 user
  flows and suggests search words; you get a deck of similar flows from other products from Mobbin (and SCRN, if
  enabled). Like or skip; liked flows go to a new section on the canvas, each flow as a row of steps.
- **Market summary.** For a section the plugin placed, or for any selected screens, the plugin asks the model for
  a summary: how the market solves the task, what to take into your design, and interesting finds. It is placed
  on the canvas next to the screens.
- **Interface.** Built with shadcn/ui and Tailwind; light and dark theme follow Figma. The window is 560×640, and
  880×720 for the deck and the liked list.
- **Big selections** don't freeze Figma: the selection is read after it has been still for 0.3 seconds, with limits
  and a time budget; screens are counted only on demand.
- **Server.** Mobbin requests are queued and retried within the rate limit; a notice is shown if results may be
  incomplete. `outputLanguage` (`en` or `ru`) sets the language of the model's answers and of the canvas texts.
