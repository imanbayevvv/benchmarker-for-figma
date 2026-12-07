// Liked flows after the deck: delete extras (with undo) or put them on the page.
import { RiDeleteBinLine } from "@remixicon/react";
import type { FlowCard } from "@benchmarker/shared";
import { t } from "../i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { imageSrc } from "./image";
import { Screen } from "./layout";

/** Above this we don't block, but warn: the canvas and the summary get slower and pricier */
const COMFORT_PICKS = 8;

interface LikedProps {
  picks: FlowCard[];
  images: ReadonlyMap<string, string | null>;
  /** All deck cards have been viewed */
  deckDone: boolean;
  busy: boolean;
  onRemove: (pick: FlowCard) => void;
  onBackToDeck: () => void;
  onPlace: () => void;
  onRestart: () => void;
  alerts: React.ReactNode;
}

export function Liked({ picks, images, deckDone, busy, onRemove, onBackToDeck, onPlace, onRestart, alerts }: LikedProps) {
  return (
    <Screen
      left={
        !deckDone && (
          <Button variant="ghost" size="xs" onClick={onBackToDeck} disabled={busy}>
            {t.backToDeckShort}
          </Button>
        )
      }
      alerts={alerts}
      footer={
        // Only when there is nothing to place: otherwise the screen would be a dead end
        picks.length === 0 && (
          <Button variant="ghost" onClick={onRestart} disabled={busy}>
            {t.newSearch}
          </Button>
        )
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-medium tracking-tight">{t.likedTitle(picks.length)}</h1>
        <Button size="lg" onClick={onPlace} disabled={busy || picks.length === 0}>
          {t.setToPage}
        </Button>
      </div>

      {picks.length > COMFORT_PICKS && <p className="shrink-0 text-xs text-muted-foreground">{t.tooManyPicked(picks.length)}</p>}

      {picks.length === 0 ? (
        <p className="text-muted-foreground">{t.nothingPicked}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {picks.map((pick) => {
            const first = pick.screens[0];
            const image = first ? images.get(first.imageUrl) : null;
            return (
              <Card key={pick.id} className="group/pick gap-0 overflow-hidden rounded-xl py-0">
                <div className="relative aspect-[207/130] w-full overflow-hidden bg-muted">
                  {image ? (
                    <img src={imageSrc(image)} alt={pick.app} className="absolute inset-0 size-full object-cover object-top" />
                  ) : image === undefined ? (
                    <Skeleton className="size-full rounded-none" />
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium" title={pick.app}>
                      {pick.app}
                    </div>
                    <div className="truncate text-xs text-muted-foreground" title={pick.name}>
                      {pick.name}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="shrink-0 opacity-0 transition-opacity group-hover/pick:opacity-100 focus-visible:opacity-100"
                    onClick={() => onRemove(pick)}
                    disabled={busy}
                    aria-label={`${t.deleted(pick.app)}`}
                  >
                    <RiDeleteBinLine />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </Screen>
  );
}
