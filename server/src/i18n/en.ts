// Server messages the designer sees: errors in the plugin, notices, login pages, the login hint in the terminal.

export const en = {
  // Requests
  badRequest: "Invalid request.",
  noRequirements: "Paste the requirements text.",
  internalError: "Internal server error. See the server terminal for details.",

  // Sources
  noSourceEnabled: "Mobbin is off and SCRN isn't enabled in the server settings (server/config.json).",
  scrnMobileOnly: "SCRN has mobile apps only. Check Mobbin to search desktop.",
  scrnDesktopViaMobbin: "SCRN has mobile apps only: desktop is searched in Mobbin only.",
  noDesktopSource: "Mobbin is off and SCRN has mobile apps only, so desktop isn't searched.",
  scrnUnavailable: "SCRN is unavailable right now — flows without it.",
  mobbinRateLimited: "Mobbin rate limit reached. Results may be incomplete. Try again in a minute.",
  noNewFlows: "No new flows found. Place the picked ones on the canvas or choose another flow.",
  noFlows: "No similar flows found. Try another flow or platform.",
  flowsFailed: "Couldn't get flows. See the server terminal for details.",

  // Login to screen services
  loginRequired: (service: string) =>
    `Sign in to ${service} once. The sign-in page has opened in your browser — if not, use the button below. After signing in, run the search again.`,
  connectFailed: (service: string) => `Couldn't connect to ${service}. Check your internet connection and try again.`,
  openToLogin: (service: string, url: string) => `Sign in to ${service}. Open in your browser:\n${url}`,
  loginFailedTitle: (service: string) => `${service} sign-in failed`,
  loginNoCode: (service: string) => `${service} didn't return an access code. Go back to Figma and run the search again.`,
  loginError: "Something went wrong. See the server terminal for details.",
  loginStale: "The sign-in link is outdated or wasn't opened from the plugin. Go back to Figma and run the search again.",
  loginDoneTitle: (service: string) => `Signed in to ${service}`,
  loginDoneText: "Go back to Figma and run the search again. You can close this tab.",

  // Model
  noApiKey: "ANTHROPIC_API_KEY isn't set on the server. Add it to server/.env and restart the server.",
  schemaFailed: "The model returned an invalid answer twice. Try again or shorten the requirements.",
  refused: "The model declined to process this text. Check that it is the task requirements.",
  keyRejected: "The API key was rejected. Check ANTHROPIC_API_KEY in server/.env.",
  noModelAccess: "The API key has no access to this model.",
  rateLimited: "Too many requests to the model. Wait a minute and try again.",
  modelUnreachable: "Can't reach the model service. Check your internet connection and try again.",
  modelBadRequest: "The model service rejected the request. See the server terminal for details.",
  modelOverloaded: "The model service is overloaded. Try again in a couple of minutes.",
  modelError: (status: number | undefined) => `Model service error (${status ?? "no status"}).`,

  // Summary
  noSummaryScreens: "There are no screens in the selection to summarize.",
  tooManySummaryScreens: (count: number) => `Too many screens (${count}): select fewer groups.`,
};

export type ServerMessages = typeof en;
