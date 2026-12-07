// The only place that knows where requirements come from.
// For now — text pasted into the plugin or read from the task card on the page.

import { UserFacingError } from "./errors";
import { t } from "./i18n";

export interface RequirementsInput {
  text: string;
}

export async function getRequirements(input: RequirementsInput): Promise<string> {
  const text = input.text.trim();
  if (!text) {
    throw new UserFacingError(t.noRequirements, 400);
  }
  return text;
}
