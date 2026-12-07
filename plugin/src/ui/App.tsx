import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  SEARCH_SOURCES,
  type FlowCard,
  type Platform,
  type PluginSettings,
  type ScenarioSearch,
  type SearchSource,
} from "@benchmarker/shared";
import type { CardInfo, RenderFlow, SelectionCount, SelectionKind } from "../messages";
import {
  countSelection,
  exportSelection,
  readLargeSelection,
  renderFlowsInFigma,
  renderSummaryInFigma,
  requestImages,
  requestPlan,
  requestSearch,
  requestSummary,
  closePlugin,
  resizeWindow,
  ServerError,
  watchSelection,
  watchTaskCard,
} from "./api";
import { Busy } from "./Busy";
import { Deck } from "./Deck";
import { Home } from "./Home";
import { Countdown, UNDO_SECONDS } from "./Countdown";
import { Liked } from "./Liked";
import { NoticeAlerts, ProblemAlert, ServerDownAlert } from "./Notices";
import { choiceToSearch, ScenarioPicker, type PlanChoice } from "./ScenarioPicker";
import { Done, PlacedQuestion, ReviewQuestion } from "./SummarySteps";
import { Toaster } from "@/components/ui/sonner";
import type { Busy as BusyState, Problem } from "./types";
import { t } from "../i18n";

/** Window sizes: up to 880 × 720 (the deck and the liked grid), a smaller one for questions and forms */
const SMALL_SIZE = { width: 560, height: 640 };
const LARGE_SIZE = { width: 880, height: 720 };
/** How many images to request from the server at once */
const IMAGES_PER_REQUEST = 40;

/**
 * What the plugin shows now:
 * form — home (and the flow picker after “Find”), deck, review — the liked flows,
 * placed — “make the summary?” after the flows are on the page,
 * ask — “review these screens?” for a selection, done — the summary is on the page.
 */
type Phase = "form" | "deck" | "review" | "placed" | "ask" | "done";

/** The deck and the picks: they live until a new search starts */
interface Session {
  search: ScenarioSearch;
  cards: FlowCard[];
  /** How many cards have been viewed */
  index: number;
  picks: FlowCard[];
  /** Decisions in order — for the “Previous” button */
  history: { id: string; liked: boolean; from: number }[];
  notices: string[];
}

/** Flows of one product go in a row: where the current card's group starts and ends */
function productGroup(cards: FlowCard[], index: number): { at: number; of: number; end: number } {
  const key = (card: FlowCard | undefined) => (card ? `${card.platform}:${card.app}` : "");
  const current = key(cards[index]);
  let start = index;
  while (start > 0 && key(cards[start - 1]) === current) start -= 1;
  let end = index + 1;
  while (end < cards.length && key(cards[end]) === current) end += 1;
  return { at: index - start + 1, of: end - start, end };
}

function toProblem(error: unknown): Problem {
  return {
    message: error instanceof Error ? error.message : t.somethingWrong,
    authUrl: error instanceof ServerError ? error.authUrl : undefined,
  };
}

interface AppProps {
  settings: PluginSettings;
  /** The server didn't respond at start */
  serverDown: boolean;
}

export function App({ settings, serverDown }: AppProps) {
  /** Sources enabled on the server: SCRN depends on the settings */
  const available = SEARCH_SOURCES.filter((source) => source !== "scrn" || settings.scrn);
  const [requirements, setRequirements] = useState("");
  /** At least one platform is always on: the last one can't be switched off */
  const [platforms, setPlatforms] = useState<Platform[]>(["mobile"]);
  /** Where to search for flows; by default in all enabled sources */
  const [sources, setSources] = useState<SearchSource[]>(available);
  const [card, setCard] = useState<CardInfo | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState<BusyState | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  /** Task flows — before the search */
  const [choice, setChoice] = useState<PlanChoice | null>(null);
  const [planNotices, setPlanNotices] = useState<string[]>([]);
  /** What is selected on the canvas: decides which summary step is offered */
  const [selection, setSelection] = useState<SelectionKind>({ kind: "none" });
  /** Screen groups of the selection for the summary: counted only when asked; null — not counted */
  const [count, setCount] = useState<SelectionCount | null>(null);
  const [counting, setCounting] = useState(false);
  /** The designer left the “review these screens?” step for a section the plugin placed: don't open it again for this selection */
  const [placedDismissed, setPlacedDismissed] = useState(false);
  /** Step images by URL: loaded when the card is viewed; null — failed to download */
  const images = useRef(new Map<string, string | null>());
  const requested = useRef(new Set<string>());
  const [, setImagesVersion] = useState(0);
  /** The text the plugin last filled in from the selection or the card */
  const autoText = useRef("");
  /** Grows with every started job and with “Cancel”: a job whose number is old drops its answer */
  const job = useRef(0);
  const phaseRef = useRef<Phase>("form");
  phaseRef.current = phase;

  // Take the requirements from the selection (or from the task card, if that is turned on).
  // If the designer has already edited the text, don't overwrite it.
  useEffect(
    () =>
      watchTaskCard((next) => {
        setCard(next);
        if (next.status !== "found" && next.status !== "selection") return;
        setRequirements((current) =>
          current.trim() === "" || current === autoText.current ? next.text : current,
        );
        autoText.current = next.text;
      }),
    [],
  );

  // Canvas selection: subscribe before the first card request so the answer isn't missed.
  // A new selection drops the old count; on the “review these screens?” step it is counted again.
  useEffect(
    () =>
      watchSelection(
        (next) => {
          setSelection(next);
          setCount(null);
          setPlacedDismissed(false);
          if (phaseRef.current === "ask") {
            setCounting(true);
            countSelection();
          } else {
            setCounting(false);
          }
        },
        (next) => {
          setCount(next);
          setCounting(false);
        },
      ),
    [],
  );

  // The deck and the liked grid need a big window, the rest a smaller one
  useEffect(() => {
    resizeWindow(phase === "deck" || phase === "review" ? LARGE_SIZE.width : SMALL_SIZE.width,
      phase === "deck" || phase === "review" ? LARGE_SIZE.height : SMALL_SIZE.height);
  }, [phase]);

  // Flows depend on the text, platform and sources: when those change, flows must be found again
  useEffect(() => {
    setChoice(null);
  }, [requirements, platforms, sources]);

  /** Loads images that aren't there yet; errors don't break the deck — the step just shows “didn't load” */
  const loadImages = useCallback(async (urls: string[]) => {
    const missing = [...new Set(urls)].filter((url) => !requested.current.has(url));
    if (missing.length === 0) return;
    for (const url of missing) requested.current.add(url);
    for (let start = 0; start < missing.length; start += IMAGES_PER_REQUEST) {
      const chunk = missing.slice(start, start + IMAGES_PER_REQUEST);
      const result = await requestImages(chunk).catch(() => chunk.map(() => null));
      chunk.forEach((url, index) => images.current.set(url, result[index] ?? null));
      setImagesVersion((version) => version + 1);
    }
  }, []);

  // Images of the current and the next card — in advance, to browse without waiting
  useEffect(() => {
    if (!session) return;
    const ahead = session.cards.slice(session.index, session.index + 2);
    void loadImages(ahead.flatMap((item) => item.screens.map((screen) => screen.imageUrl)));
  }, [session, loadImages]);

  // The liked grid shows the first screen of each flow
  useEffect(() => {
    if (!session || phase !== "review") return;
    void loadImages(session.picks.flatMap((item) => item.screens.slice(0, 1).map((screen) => screen.imageUrl)));
  }, [session, phase, loadImages]);

  // SCRN is mobile only: without Mobbin there's nowhere to search desktop
  const sourcesFit = sources.includes("mobbin") || (sources.includes("scrn") && platforms.includes("mobile"));
  const canFind = !busy && requirements.trim().length > 0 && platforms.length > 0 && sourcesFit;

  /** Starts a job: shows the waiting screen. The returned number tells later whether it was cancelled. */
  function begin(state: BusyState): number {
    job.current += 1;
    setProblem(null);
    setBusy(state);
    return job.current;
  }

  /** The job is still the current one (not cancelled, not replaced) */
  const alive = (id: number) => job.current === id;

  function cancel() {
    job.current += 1;
    setBusy(null);
  }

  async function handlePlan() {
    const id = begin({ title: t.busyFinding, cancelable: true });
    try {
      const result = await requestPlan({ requirements, platforms, sources });
      if (!alive(id)) return;
      setChoice({ plan: result.plan, scenario: 0 });
      setPlanNotices(result.notices);
    } catch (error) {
      if (alive(id)) setProblem(toProblem(error));
    } finally {
      if (alive(id)) setBusy(null);
    }
  }

  async function handleSearch() {
    const search = choice ? choiceToSearch(choice) : null;
    if (!search) return;
    const id = begin({ title: t.busyFinding, detail: t.loadingSearch(platforms.includes("mobile") && sources.includes("scrn")), cancelable: true });
    try {
      const result = await requestSearch({ platforms, sources, search, excludeFlowIds: [], excludeApps: [] });
      if (!alive(id)) return;
      setSession({
        search,
        cards: result.flows,
        index: 0,
        picks: [],
        history: [],
        notices: [...new Set([...planNotices, ...result.notices])],
      });
      setPhase("deck");
    } catch (error) {
      if (alive(id)) setProblem(toProblem(error));
    } finally {
      if (alive(id)) setBusy(null);
    }
  }

  /** Move to the next card: “Like”, “Noooooo” or “Skip product” (skip the whole group) */
  const move = useCallback(
    (liked: boolean, to: number) => {
      if (!session) return;
      const current = session.cards[session.index];
      if (!current) return;
      const picks = liked ? [...session.picks, current] : session.picks;
      const next: Session = {
        ...session,
        index: to,
        picks,
        history: [...session.history, { id: current.id, liked, from: session.index }],
      };
      setSession(next);
      if (next.index >= next.cards.length) setPhase("review");
    },
    [session],
  );

  const decide = useCallback((liked: boolean) => session && move(liked, session.index + 1), [session, move]);

  const skipProduct = useCallback(() => {
    if (!session) return;
    move(false, productGroup(session.cards, session.index).end);
  }, [session, move]);

  const undo = useCallback(() => {
    if (!session) return;
    const last = session.history[session.history.length - 1];
    if (!last) return;
    setSession({
      ...session,
      index: last.from,
      picks: last.liked ? session.picks.filter((item) => item.id !== last.id) : session.picks,
      history: session.history.slice(0, -1),
    });
    setPhase("deck");
  }, [session]);

  async function handlePlace() {
    if (!session || session.picks.length === 0) return;
    const id = begin({ title: t.busyImages, cancelable: false });
    try {
      await loadImages(session.picks.flatMap((item) => item.screens.map((screen) => screen.imageUrl)));
      const flows: RenderFlow[] = session.picks.map(({ id: _id, priority: _priority, screens, ...flow }) => ({
        ...flow,
        screens: screens.flatMap((screen) => {
          const imageBase64 = images.current.get(screen.imageUrl);
          return imageBase64 ? [{ imageBase64, sourceUrl: screen.sourceUrl }] : [];
        }),
      }));

      setBusy({ title: t.busyPlacing, cancelable: false });
      await renderFlowsInFigma(flows.filter((flow) => flow.screens.length > 0));
      setPhase("placed");
    } catch (error) {
      if (alive(id)) setProblem(toProblem(error));
    } finally {
      if (alive(id)) setBusy(null);
    }
  }

  /** Summary of the selection (a section the plugin placed, or screens the designer picked) */
  async function handleSummary() {
    const id = begin({ title: t.busyExporting, cancelable: false });
    try {
      const groups = await exportSelection((progress) => {
        if (alive(id)) {
          setBusy({
            title: t.busyReviewing(progress.name),
            progress: { current: progress.current, total: progress.total },
            cancelable: false,
          });
        }
      });
      if (groups.length === 0) throw new Error(t.noScreensSelected);
      const screens = groups.reduce((sum, group) => sum + group.images.length, 0);
      setBusy({ title: t.busySummary, detail: t.busySummaryDetail(screens), cancelable: true });
      const summary = await requestSummary({ requirements, groups });
      if (!alive(id)) return;
      setBusy({ title: t.busyPlacing, cancelable: false });
      await renderSummaryInFigma(summary, groups.length, screens);
      setPhase("done");
    } catch (error) {
      if (alive(id)) {
        setProblem(toProblem(error));
        // Back to the step the designer came from
        if (phaseRef.current === "placed" || phaseRef.current === "ask") setPhase(phaseRef.current);
      }
    } finally {
      if (alive(id)) setBusy(null);
    }
  }

  /** “Summarize selected screens…”: count first, then ask */
  function openReviewQuestion() {
    setProblem(null);
    setCount(null);
    setCounting(true);
    setPhase("ask");
    countSelection();
  }

  /** “Use selection”: read the task text of a large selection after all */
  function handleUseSelection() {
    setCard(null);
    readLargeSelection();
  }

  /** Delete a liked flow; the toast brings it back to the same place */
  function removePick(pick: FlowCard) {
    if (!session) return;
    const at = session.picks.findIndex((item) => item.id === pick.id);
    if (at < 0) return;
    setSession({ ...session, picks: session.picks.filter((item) => item.id !== pick.id) });
    toast(t.deleted(pick.app), {
      duration: UNDO_SECONDS * 1000,
      icon: <Countdown />,
      action: {
        label: t.undoDelete,
        onClick: () =>
          setSession((current) => {
            if (!current || current.picks.some((item) => item.id === pick.id)) return current;
            const picks = [...current.picks];
            picks.splice(Math.min(at, picks.length), 0, pick);
            return { ...current, picks };
          }),
      },
    });
  }

  function restart() {
    setPlacedDismissed(true);
    setSession(null);
    setProblem(null);
    setChoice(null);
    setPhase("form");
  }

  const alerts = (
    <>
      {phase === "form" && serverDown && <ServerDownAlert />}
      {problem && <ProblemAlert problem={problem} />}
    </>
  );
  const noticeAlerts = (notices: string[]) => (
    <>
      {alerts}
      <NoticeAlerts notices={notices} />
    </>
  );

  const current = session?.cards[session.index];
  const showSummaryLink =
    selection.kind === "other" && card !== null && card.status !== "selection" && card.status !== "found";

  let screen: React.ReactNode;
  if (busy) {
    screen = <Busy busy={busy} onCancel={cancel} />;
  } else if (phase === "deck" && session && current) {
    screen = (
      <Deck
        card={current}
        images={images.current}
        position={session.index + 1}
        total={session.cards.length}
        picked={session.picks.length}
        canUndo={session.history.length > 0}
        group={productGroup(session.cards, session.index)}
        onLike={() => decide(true)}
        onSkip={() => decide(false)}
        onSkipProduct={skipProduct}
        onUndo={undo}
        onFinish={() => setPhase("review")}
        alerts={noticeAlerts(session.notices)}
      />
    );
  } else if ((phase === "review" || phase === "deck") && session) {
    screen = (
      <Liked
        picks={session.picks}
        images={images.current}
        deckDone={session.index >= session.cards.length}
        busy={false}
        onRemove={removePick}
        onBackToDeck={() => setPhase("deck")}
        onPlace={handlePlace}
        onRestart={restart}
        alerts={noticeAlerts(session.notices)}
      />
    );
  } else if (phase === "placed") {
    screen = <PlacedQuestion onYes={handleSummary} onNo={restart} alerts={alerts} />;
  } else if (phase === "ask") {
    screen = (
      <ReviewQuestion
        count={count}
        counting={counting}
        onYes={handleSummary}
        onBack={() => setPhase("form")}
        alerts={alerts}
      />
    );
  } else if (phase === "done") {
    screen = <Done onClose={closePlugin} />;
  } else if (choice) {
    screen = (
      <ScenarioPicker
        choice={choice}
        sources={sources}
        onChange={setChoice}
        onContinue={handleSearch}
        onBack={() => setChoice(null)}
        alerts={noticeAlerts(planNotices)}
      />
    );
  } else if (selection.kind === "placed" && !placedDismissed) {
    // A section the plugin placed is selected: its screens are known from the mark, no counting
    screen = (
      <ReviewQuestion
        count={null}
        knownScreens={selection.screens}
        counting={false}
        onYes={handleSummary}
        onBack={() => setPlacedDismissed(true)}
        alerts={alerts}
      />
    );
  } else {
    screen = (
      <Home
        requirements={requirements}
        onRequirements={setRequirements}
        available={available}
        sources={sources}
        onSources={setSources}
        platforms={platforms}
        onPlatforms={setPlatforms}
        card={card}
        onUseSelection={handleUseSelection}
        sourcesFit={sourcesFit}
        canFind={canFind}
        onFind={handlePlan}
        showSummaryLink={showSummaryLink}
        onSummarizeSelected={openReviewQuestion}
        alerts={alerts}
      />
    );
  }

  return (
    <>
      {screen}
      <Toaster position="bottom-center" />
    </>
  );
}
