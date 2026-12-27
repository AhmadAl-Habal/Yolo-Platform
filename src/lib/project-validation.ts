import type { MessageKey } from "@/lib/i18n";

/** Map structured schema issue codes, not arbitrary server messages. */
export function projectFieldMessageKey(field: string, issueCode: string): MessageKey {
  if (field === "name" && issueCode === "too_small") return "projectNameMin";
  if (field === "slug") return "projectSlugInvalid";
  if ((field === "name" || field === "domainLabel") && issueCode === "too_big") return "projectMax80";
  if (field === "description" && issueCode === "too_big") return "projectMax500";
  return "projectFieldInvalid";
}
