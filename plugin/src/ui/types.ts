// Shared UI state types.

export interface Problem {
  message: string;
  /** Sign-in page to open (Mobbin / SCRN) */
  authUrl?: string;
}

/** What the plugin is waiting for: a full-screen progress view */
export interface Busy {
  title: string;
  detail?: string;
  /** “3 of 11” and a bar */
  progress?: { current: number; total: number };
  /** The request can be abandoned: its answer is ignored. Work inside Figma can't be. */
  cancelable: boolean;
}
