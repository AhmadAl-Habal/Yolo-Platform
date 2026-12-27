import type { MessageKey } from "@/lib/i18n";
/** A localized, safe action summary with optional non-sensitive detail. */
export class ActionError extends Error {
  constructor(public readonly messageKey: MessageKey, detail = "") { super(detail); }
}
