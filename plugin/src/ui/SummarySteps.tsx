// The questions around the market summary: after placing flows, before reviewing selected screens, when done.
import { RiCheckboxCircleLine, RiLoader4Line, RiStackLine } from "@remixicon/react";
import { t } from "../i18n";
import type { SelectionCount } from "../messages";
import { Button } from "@/components/ui/button";
import { HeroTile, Screen, Title } from "./layout";

/** Flows are on the page: make the summary? */
export function PlacedQuestion({ onYes, onNo, alerts }: { onYes: () => void; onNo: () => void; alerts: React.ReactNode }) {
  return (
    <Screen center alerts={alerts}>
      <RiCheckboxCircleLine className="size-10" />
      <Title className="max-w-[640px] text-3xl">{t.readyAskSummary}</Title>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="lg" onClick={onNo}>
          {t.noMyself}
        </Button>
        <Button size="lg" onClick={onYes}>
          {t.yesDefinitely}
        </Button>
      </div>
    </Screen>
  );
}

interface ReviewQuestionProps {
  /** null — not counted yet */
  count: SelectionCount | null;
  /** Already known without counting (a section the plugin placed) */
  knownScreens?: number;
  counting: boolean;
  onYes: () => void;
  onBack: () => void;
  alerts: React.ReactNode;
}

/** The selected screens were counted: review them? */
export function ReviewQuestion({ count, knownScreens, counting, onYes, onBack, alerts }: ReviewQuestionProps) {
  const info = count?.kind === "counted" ? count.info : null;
  const known = knownScreens !== undefined;
  const ready = known || (info !== null && info.groups.length > 0 && !info.tooMany);
  let line: string | null = null;
  if (known) line = t.screensDetected(knownScreens);
  else if (counting || count === null) line = null;
  else if (count.kind === "too-big") line = t.selectionTooBig;
  else if (count.kind === "failed") line = count.message;
  else if (info && info.groups.length === 0) line = t.noScreensSelected;
  else if (info) line = info.tooMany ? t.tooManyGroups(info.maxGroups) : t.screensDetected(info.screens);

  return (
    <Screen
      left={
        <Button variant="ghost" size="xs" onClick={onBack}>
          {t.toMainPage}
        </Button>
      }
      alerts={alerts}
      center
    >
      <HeroTile>
        {!known && (counting || count === null) ? <RiLoader4Line className="size-10 animate-spin" /> : <RiStackLine className="size-10" />}
      </HeroTile>
      <Title className="text-3xl">{t.reviewThese}</Title>
      <p className="max-w-96 text-sm text-muted-foreground">{line ?? t.countingScreens}</p>
      {ready && info && info.taken < info.screens && (
        <p className="max-w-96 text-xs text-muted-foreground">{t.summaryWillUse(info.taken)}</p>
      )}
      <Button size="lg" onClick={onYes} disabled={!ready}>
        {t.yepReview}
      </Button>
    </Screen>
  );
}

/** The summary is on the page */
export function Done({ onClose }: { onClose: () => void }) {
  return (
    <Screen center>
      <RiCheckboxCircleLine className="size-10" />
      <Title className="text-3xl">{t.ready}</Title>
      <Button size="lg" onClick={onClose}>
        {t.close}
      </Button>
    </Screen>
  );
}
