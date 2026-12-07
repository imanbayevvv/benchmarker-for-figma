// Errors and notices: alerts at the top of a screen.
import { RiErrorWarningLine, RiInformationLine } from "@remixicon/react";
import { t } from "../i18n";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Problem } from "./types";

export function ProblemAlert({ problem }: { problem: Problem }) {
  return (
    <Alert variant="destructive">
      <RiErrorWarningLine />
      <AlertDescription>
        <p>{problem.message}</p>
        {problem.authUrl && (
          <Button asChild variant="outline" size="sm" className="mt-2">
            <a href={problem.authUrl} target="_blank" rel="noreferrer">
              {t.openLogin}
            </a>
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

/** Server notices, e.g. “Mobbin rate limit reached, results may be incomplete” */
export function NoticeAlerts({ notices }: { notices: string[] }) {
  return (
    <>
      {notices.map((notice) => (
        <Alert key={notice}>
          <RiInformationLine />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ))}
    </>
  );
}

export function ServerDownAlert() {
  return (
    <Alert variant="destructive">
      <RiErrorWarningLine />
      <AlertDescription>{t.serverDown}</AlertDescription>
    </Alert>
  );
}
