// Plugin UI texts and errors: English only. Names on the canvas are in canvas.ts.
import { CANVAS_TEXTS } from "./canvas";

export const en = {
  platforms: CANVAS_TEXTS.en.platforms,
  priority: { main: "Main", important: "Important" },
  stepsCount: CANVAS_TEXTS.en.stepsCount,
  step: CANVAS_TEXTS.en.step,

  // Task form
  requirementsPlaceholder: "Select a frame or a text layer with the task — its text appears here. Or paste the description.",
  scrnMobileOnly: "SCRN has mobile apps only — check Mobbin or the mobile platform",

  // Status
  somethingWrong: "Something went wrong.",
  openLogin: "Open sign-in page",
  serverDown: "The server isn't running. Run npm run dev in a terminal and reopen the plugin.",
  loadingSearch: (scrn: boolean) =>
    `Searching for similar flows in ${scrn ? "Mobbin and SCRN" : "Mobbin"}. This can take a minute…`,
  noScreensSelected: "There are no screens in the selection.",

  // Hint under the task field
  taskReading: "Reading the selection…",
  taskFromSelection: "Text taken from the selection. You can edit it.",
  taskNothingSelected: "Nothing selected — select a frame or a text layer with the task, or paste the description.",
  taskUnsuitable: "The selection has too much text or looks like screens, not a task — select the task frame or paste the description.",
  taskLarge: "Selection is large — select the task text or frame",
  useSelection: "Use selection",
  cardFound: (title: string) => `Requirements taken from the task card “${title}”. You can edit the text.`,
  cardNoText: (title: string) => `The requirements block in the card “${title}” is empty or missing — paste the text manually.`,
  cardTimeout: "The task card search took too long and was stopped — select the card itself or paste the description.",

  // Scenario picker
  fieldSearchNames: "Mobbin — short names",
  fieldSearchNamesHint: "in English, comma-separated: access controls, team permissions",
  fieldScrnFlowTags: "SCRN — flow type",
  fieldScrnFlowTagsHint: "as in SCRN (Russian), comma-separated: Онбординг, Денежные переводы",
  fieldScrnWords: "SCRN — words in the title",
  fieldScrnWordsHint: "in Russian (SCRN titles are Russian), comma-separated: первый запуск, новой версии",

  // Deck
  imageFailed: "Image didn't load",
  back: "Back",
  like: "Like →",

  // Review
  newSearch: "New search",
  nothingPicked: "Nothing picked yet.",
  remove: "Remove",
  tooManyPicked: (count: number) => `${count} picked — many sections on the canvas, the summary will take longer and cost more.`,

  // Selection
  tooManyGroups: (max: number) => `Too many groups for one summary — select ${max} at most.`,
  summarize: "Summarize selection",
  summarizeSelected: "Summarize selected screens…",
  countingScreens: "Counting screens…",
  selectionTooBig: "The selection is too big to count screens — select fewer sections or flows.",

  // Screens (wireframe copy)
  homeTitle: "hi, what for today?",
  whereToFind: "where to find",
  platformLabel: "platform",
  platformShort: { mobile: "Mobile", desktop: "Desktop" },
  sourceChip: { mobbin: "Mobbin", scrn: "scrn.gallery" },
  find: "Find",
  pickerTitle: "What flow most describes your request?",
  mostRelevant: "Most relevant",
  continue: "Continue",
  editWords: "Edit search words",
  backShort: "← Back",
  cancel: "Cancel",
  busyFinding: "Finding optimal flows",
  busyImages: "Loading step images…",
  busyPlacing: "Hmm, okay, going to the section",
  busyReviewing: (name: string) => `Reviewing ${name}…`,
  busyExporting: "Capturing screens…",
  busySummary: "Please wait, I’m working (not that I love it, but okay)",
  busySummaryDetail: (screens: number) => `${screens} ${screens === 1 ? "screen goes" : "screens go"} to the model. This can take a minute.`,
  progressOf: (current: number, total: number) => `${current} of ${total}`,
  previous: "← Previous",
  goToLiked: "I’m tired, go to Liked →",
  skipProduct: "Skip product",
  nextProduct: "Next product",
  flowOfProductShort: (at: number, of: number) => `${at}/${of} of this product`,
  noooo: "Noooooo",
  likeShort: "Like",
  likedCount: (picked: number) => `${picked} liked`,
  backToDeckShort: "← No, see what’s left",
  likedTitle: (count: number) => `Liked ◦ ${count}`,
  setToPage: "Set to page",
  deleted: (name: string) => `${name} deleted`,
  undoDelete: "misshot, return",
  readyAskSummary: "Ready. Want me to make a summary?",
  noMyself: "No, I’ll do it myself",
  yesDefinitely: "Yes, definitely",
  reviewThese: "Review these screens?",
  screensDetected: (count: number) => `${count} ${count === 1 ? "screen" : "screens"} detected`,
  yepReview: "Yep, review",
  toMainPage: "← to the main page",
  ready: "Ready",
  close: "Close",
  summaryWillUse: (taken: number) => `The summary will use ${taken} ${taken === 1 ? "screen" : "screens"}, evenly from each group.`,

  // Server connection
  serverUnreachable: "Couldn't reach the server. Check that npm run dev is running in a terminal.",
  serverStatus: (status: number) => `The server returned error ${status}.`,
  serverBadFormat: "The server returned an unexpected response format.",

  // Plugin main thread
  selectScreens: "Select sections or frames with competitor screens.",
  tooManySelected: (groups: number, limit: number, min: number) =>
    `Selected groups: ${groups}. A summary takes at most ${limit}, with ${min} screens minimum each.`,
  captureFailed: (details: string) => `Couldn't capture screens: ${details}`,
  summaryFailed: (details: string) => `Couldn't place the summary: ${details}`,
  renderFailed: (details: string) => `Couldn't place the flows: ${details}`,
  noImagesPlaced: "no image could be placed",
};

export type Messages = typeof en;
