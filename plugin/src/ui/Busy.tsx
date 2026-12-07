// Waiting: what the plugin is doing right now. Search and the model can be abandoned (their answer is dropped).
import { RiLoader4Line } from "@remixicon/react";
import { t } from "../i18n";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { HeroTile, Screen, Title } from "./layout";
import type { Busy as BusyState } from "./types";

export function Busy({ busy, onCancel }: { busy: BusyState; onCancel: () => void }) {
  const { progress } = busy;
  return (
    <Screen
      center
      footer={
        busy.cancelable && (
          <Button variant="outline" size="lg" className="mx-auto min-w-52" onClick={onCancel}>
            {t.cancel}
          </Button>
        )
      }
    >
      <HeroTile>
        <RiLoader4Line className="size-10 animate-spin" />
      </HeroTile>
      <Title className="max-w-[640px] text-3xl">{busy.title}</Title>
      {progress && (
        <div className="flex w-64 flex-col items-center gap-2">
          <span className="text-sm text-muted-foreground">{t.progressOf(progress.current, progress.total)}</span>
          <Progress value={(progress.current / progress.total) * 100} className="h-1.5" />
        </div>
      )}
      {busy.detail && <p className="max-w-96 text-sm text-muted-foreground">{busy.detail}</p>}
    </Screen>
  );
}
