// The number in the “deleted” toast: seconds left to bring the flow back.
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";

/** How long the toast with “misshot, return” stays */
export const UNDO_SECONDS = 3;

export function Countdown({ seconds = UNDO_SECONDS }: { seconds?: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const timer = window.setInterval(() => setLeft((value) => Math.max(1, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <Badge variant="outline" className="tabular-nums">
      {left}
    </Badge>
  );
}
