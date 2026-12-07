// Pick one task flow (the main one is preselected) and, if needed, edit how to search for it:
// short names for Mobbin, flow types and words for SCRN. You can add your own, e.g. «новой версии».
import { RiCheckboxCircleFill, RiSearchEyeLine } from "@remixicon/react";
import type { Scenario, ScenarioPlan, ScenarioSearch, SearchSource } from "@benchmarker/shared";
import { t } from "../i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { HeroTile, Screen, Title } from "./layout";

export interface PlanChoice {
  plan: ScenarioPlan;
  /** Which flow is picked; the first is the main one */
  scenario: number;
}

interface ScenarioPickerProps {
  choice: PlanChoice;
  sources: SearchSource[];
  onChange: (choice: PlanChoice) => void;
  onContinue: () => void;
  onBack: () => void;
  alerts: React.ReactNode;
}

type ListField = "searchNames" | "scrnFlowTags" | "scrnWords";

const fields: { field: ListField; source: SearchSource; label: string; hint: string }[] = [
  { field: "searchNames", source: "mobbin", label: t.fieldSearchNames, hint: t.fieldSearchNamesHint },
  { field: "scrnFlowTags", source: "scrn", label: t.fieldScrnFlowTags, hint: t.fieldScrnFlowTagsHint },
  { field: "scrnWords", source: "scrn", label: t.fieldScrnWords, hint: t.fieldScrnWordsHint },
];

export function ScenarioPicker({ choice, sources, onChange, onContinue, onBack, alerts }: ScenarioPickerProps) {
  const selected = choice.plan.scenarios[choice.scenario];

  function update(field: ListField, text: string) {
    const values = text
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    onChange({
      ...choice,
      plan: {
        ...choice.plan,
        scenarios: choice.plan.scenarios.map((item, index) =>
          index === choice.scenario ? ({ ...item, [field]: values } as Scenario) : item,
        ),
      },
    });
  }

  return (
    <Screen
      left={
        <Button variant="ghost" size="xs" onClick={onBack}>
          {t.backShort}
        </Button>
      }
      alerts={alerts}
      footer={
        <Button size="lg" className="mx-auto min-w-40" onClick={onContinue}>
          {t.continue}
        </Button>
      }
    >
      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col items-center justify-center gap-5 text-center">
        <HeroTile>
          <RiSearchEyeLine className="size-10" />
        </HeroTile>
        <Title>{t.pickerTitle}</Title>

        <ToggleGroup
          type="single"
          variant="outline"
          orientation="vertical"
          className="w-full"
          value={String(choice.scenario)}
          onValueChange={(next) => next !== "" && onChange({ ...choice, scenario: Number(next) })}
        >
          {choice.plan.scenarios.map((item, index) => {
            const on = index === choice.scenario;
            return (
              <ToggleGroupItem
                key={`${index}-${item.title}`}
                value={String(index)}
                className="h-auto min-h-10 justify-between gap-3 whitespace-normal py-2 text-left data-[state=on]:bg-secondary data-[state=on]:font-medium"
              >
                <span>{item.title}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {index === 0 && <Badge variant="secondary">{t.mostRelevant}</Badge>}
                  {on && <RiCheckboxCircleFill className="size-4" />}
                </span>
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>

        {selected && (
          <Collapsible className="w-full text-left">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="text-muted-foreground">
                {t.editWords}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 flex flex-col gap-3">
              {fields
                .filter((item) => sources.includes(item.source))
                .map((item) => (
                  <div className="flex flex-col gap-1" key={`${choice.scenario}-${item.field}`}>
                    <Label>{item.label}</Label>
                    {/* Uncontrolled: otherwise a trailing comma would be erased while typing */}
                    <Input
                      defaultValue={selected[item.field].join(", ")}
                      onChange={(event) => update(item.field, event.target.value)}
                    />
                    <span className="text-xs text-muted-foreground">{item.hint}</span>
                  </div>
                ))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </Screen>
  );
}

/** The picked flow — into a search request */
export function choiceToSearch(choice: PlanChoice): ScenarioSearch | null {
  const scenario = choice.plan.scenarios[choice.scenario];
  if (!scenario) return null;
  return {
    taskIntent: choice.plan.taskIntent,
    scrnCategory: choice.plan.scrnCategory,
    priorityDomain: choice.plan.priorityDomain,
    scenario,
  };
}
