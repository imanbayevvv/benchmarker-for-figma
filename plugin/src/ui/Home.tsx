// Home: the task text, where to look, which platform. “Find” starts the search for task flows.
import { RiCheckboxCircleFill, RiSearchEyeLine } from "@remixicon/react";
import { PLATFORMS, type Platform, type SearchSource } from "@benchmarker/shared";
import { t } from "../i18n";
import type { CardInfo } from "../messages";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { HeroTile, Screen, Title } from "./layout";

interface HomeProps {
  requirements: string;
  onRequirements: (text: string) => void;
  /** Sources enabled on the server */
  available: SearchSource[];
  sources: SearchSource[];
  onSources: (sources: SearchSource[]) => void;
  platforms: Platform[];
  onPlatforms: (platforms: Platform[]) => void;
  card: CardInfo | null;
  onUseSelection: () => void;
  /** SCRN only has mobile apps */
  sourcesFit: boolean;
  canFind: boolean;
  onFind: () => void;
  /** Anything else is selected: the small link under the form */
  showSummaryLink: boolean;
  onSummarizeSelected: () => void;
  alerts: React.ReactNode;
}

export function Home(props: HomeProps) {
  const { sources, platforms } = props;
  return (
    <Screen
      alerts={props.alerts}
      footer={
        <>
          {props.showSummaryLink && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={props.onSummarizeSelected}>
              {t.summarizeSelected}
            </Button>
          )}
          <Button size="lg" className="ml-auto min-w-32" onClick={props.onFind} disabled={!props.canFind}>
            {t.find}
          </Button>
        </>
      }
    >
      <div className="mx-auto flex w-full max-w-[470px] flex-1 flex-col items-center justify-center gap-5 text-center">
        <HeroTile>
          <RiSearchEyeLine className="size-10" />
        </HeroTile>
        <Title className="text-3xl">{t.homeTitle}</Title>

        <div className="w-full">
          <Textarea
            value={props.requirements}
            onChange={(event) => props.onRequirements(event.target.value)}
            placeholder={t.requirementsPlaceholder}
            className="min-h-28 resize-none rounded-3xl text-left"
          />
          <CardHint card={props.card} onUseSelection={props.onUseSelection} />
        </div>

        {props.available.length > 1 && (
          <Group label={t.whereToFind}>
            <ToggleGroup
              type="multiple"
              variant="outline"
              value={sources}
              onValueChange={(next) => next.length > 0 && props.onSources(next as SearchSource[])}
            >
              {props.available.map((source) => (
                <Chip key={source} value={source} on={sources.includes(source)}>
                  {t.sourceChip[source]}
                </Chip>
              ))}
            </ToggleGroup>
            {!props.sourcesFit && <Note>{t.scrnMobileOnly}</Note>}
          </Group>
        )}

        <Group label={t.platformLabel}>
          <ToggleGroup
            type="multiple"
            variant="outline"
            value={platforms}
            onValueChange={(next) => next.length > 0 && props.onPlatforms(next as Platform[])}
          >
            {PLATFORMS.map((platform) => (
              <Chip key={platform} value={platform} on={platforms.includes(platform)}>
                {t.platformShort[platform]}
              </Chip>
            ))}
          </ToggleGroup>
        </Group>
      </div>
    </Screen>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <span className="max-w-80 text-xs text-muted-foreground">{children}</span>;
}

/** A toggle with a check mark when it is on */
function Chip({ value, on, children }: { value: string; on: boolean; children: React.ReactNode }) {
  return (
    <ToggleGroupItem value={value} className="min-w-28 gap-1.5 data-[state=on]:bg-secondary data-[state=on]:font-medium">
      {children}
      {on && <RiCheckboxCircleFill className="size-3.5" />}
    </ToggleGroupItem>
  );
}

/** Under the task field: where the text came from, or why there is none */
function CardHint({ card, onUseSelection }: { card: CardInfo | null; onUseSelection: () => void }) {
  const hint = (text: string) => <p className="mt-2 text-xs text-muted-foreground">{text}</p>;
  if (!card) return hint(t.taskReading);
  switch (card.status) {
    case "found":
      return hint(t.cardFound(card.title));
    case "no-essence":
      return hint(t.cardNoText(card.title));
    case "selection":
      return hint(t.taskFromSelection);
    case "none":
      return hint(t.taskNothingSelected);
    case "unsuitable":
      return hint(t.taskUnsuitable);
    case "timeout":
      return hint(t.cardTimeout);
    case "missing":
      return null;
    case "large":
      return (
        <div className="mt-2 flex items-center justify-between gap-3 text-left text-xs text-muted-foreground">
          <span>{t.taskLarge}</span>
          <Button variant="outline" size="xs" onClick={onUseSelection}>
            {t.useSelection}
          </Button>
        </div>
      );
  }
}
