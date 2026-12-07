// Frame of every screen: a thin top row with links, content that scrolls, and actions pinned to the bottom.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ScreenProps {
  /** Small links at the top: previous / next */
  left?: ReactNode;
  right?: ReactNode;
  /** Errors and notices under the top row */
  alerts?: ReactNode;
  /** Pinned to the bottom, outside the scroll */
  footer?: ReactNode;
  /** Content in the middle of the window instead of at the top */
  center?: boolean;
  children: ReactNode;
  className?: string;
}

export function Screen({ left, right, alerts, footer, center, children, className }: ScreenProps) {
  return (
    <div className="flex h-full flex-col">
      {(left || right) && (
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3">
          <div>{left}</div>
          <div>{right}</div>
        </header>
      )}
      {alerts && <div className="flex shrink-0 flex-col gap-2 px-4 pt-3">{alerts}</div>}
      <main
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4",
          center && "items-center justify-center text-center",
          className,
        )}
      >
        {children}
      </main>
      {footer && <footer className="flex shrink-0 items-center gap-3 px-4 pb-4 pt-2">{footer}</footer>}
    </div>
  );
}

/** The grey tile above a title: a Remix icon on it */
export function HeroTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid size-[120px] shrink-0 place-items-center rounded-[28px] bg-muted text-muted-foreground", className)}>
      {children}
    </div>
  );
}

/** Large heading in the heading font */
export function Title({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn("font-heading text-2xl font-medium tracking-tight", className)}>{children}</h1>;
}
