// The flow deck: one card is one product's flow, steps in a horizontally scrolling strip.
// “Noooooo” / “Like” — buttons and the ← → keys.
import { useEffect } from "react";
import { RiHeartFill } from "@remixicon/react";
import { SCREEN_SOURCE_LABELS, type FlowCard } from "@benchmarker/shared";
import { t } from "../i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { imageSrc } from "./image";
import { Screen } from "./layout";

interface DeckProps {
  card: FlowCard;
  /** Step images by URL: undefined — still loading, null — failed to download */
  images: ReadonlyMap<string, string | null>;
  position: number;
  total: number;
  picked: number;
  canUndo: boolean;
  /** Position of the card among this product's flows */
  group: { at: number; of: number };
  onLike: () => void;
  onSkip: () => void;
  /** Skip the remaining flows of this product */
  onSkipProduct: () => void;
  onUndo: () => void;
  onFinish: () => void;
  alerts: React.ReactNode;
}

export function Deck({
  card,
  images,
  position,
  total,
  picked,
  canUndo,
  group,
  onLike,
  onSkip,
  onSkipProduct,
  onUndo,
  onFinish,
  alerts,
}: DeckProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") onLike();
      else if (event.key === "ArrowLeft") onSkip();
      else if (event.key === "ArrowDown") onSkipProduct();
      else if (event.key === "Backspace" && canUndo) onUndo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onLike, onSkip, onSkipProduct, onUndo, canUndo]);

  const mobile = card.platform === "mobile";
  const canSkipProduct = group.of > 1 && group.at < group.of;
  const skipButton = canSkipProduct && (
    <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={onSkipProduct}>
      {mobile ? t.skipProduct : t.nextProduct}
    </Button>
  );
  const meta = (
    <>
      {SCREEN_SOURCE_LABELS[card.source]} · {t.stepsCount(card.screens.length)}
    </>
  );

  return (
    <Screen
      left={
        <Button variant="ghost" size="xs" onClick={onUndo} disabled={!canUndo}>
          {t.previous}
        </Button>
      }
      right={
        <Button variant="ghost" size="xs" onClick={onFinish}>
          {t.goToLiked}
        </Button>
      }
      alerts={alerts}
      className="gap-3 overflow-hidden"
      footer={
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Button variant="secondary" size="lg" className="w-36 justify-self-start" onClick={onSkip}>
            {t.noooo}
          </Button>
          <div className="text-center text-sm">
            <div>{t.progressOf(position, total)}</div>
            <div className="text-xs text-muted-foreground">{t.likedCount(picked)}</div>
          </div>
          <Button size="lg" className="w-36 justify-self-end" onClick={onLike}>
            <RiHeartFill />
            {t.likeShort}
          </Button>
        </div>
      }
    >
      <header className="shrink-0">
        {mobile ? (
          <>
            <div className="flex items-center gap-3">
              <a
                className="font-heading text-3xl font-medium tracking-tight hover:underline"
                href={card.url}
                target="_blank"
                rel="noreferrer"
              >
                {card.app}
              </a>
              {card.priority && <Badge variant="secondary">{t.priority[card.priority]}</Badge>}
              {skipButton}
            </div>
            <p className="text-muted-foreground">
              {card.name} · <span className="text-xs">{meta}</span>
              {group.of > 1 && <span className="text-xs"> · {t.flowOfProductShort(group.at, group.of)}</span>}
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <a
                className="font-heading text-2xl font-medium tracking-tight hover:underline"
                href={card.url}
                target="_blank"
                rel="noreferrer"
              >
                {card.app}, {card.name}
              </a>
              {card.priority && <Badge variant="secondary">{t.priority[card.priority]}</Badge>}
              {group.of > 1 && (
                <span className="text-xs text-muted-foreground">{t.flowOfProductShort(group.at, group.of)}</span>
              )}
              {skipButton}
            </div>
            <p className="text-xs text-muted-foreground">{meta}</p>
          </>
        )}
      </header>

      <div className="strip flex min-h-0 flex-1 gap-3 overflow-x-auto pb-3" key={card.id}>
        {card.screens.map((screen, index) => {
          const image = images.get(screen.imageUrl);
          const width = mobile ? "w-[210px]" : "w-[620px]";
          return (
            <div className="h-full shrink-0" key={screen.imageUrl}>
              {image ? (
                <img
                  src={imageSrc(image)}
                  alt={t.step(index + 1)}
                  className="h-full w-auto max-w-none rounded-3xl border"
                />
              ) : image === null ? (
                <div className={cn("grid h-full place-items-center rounded-3xl bg-muted text-xs text-muted-foreground", width)}>
                  {t.imageFailed}
                </div>
              ) : (
                <Skeleton className={cn("h-full rounded-3xl", width)} />
              )}
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
