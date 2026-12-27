import type { MessageKey } from "@/lib/i18n";

const errors: Record<string, MessageKey> = {
  UNAUTHORIZED: "importUnauthorized",
  UNTRUSTED_ORIGIN: "importOrigin",
  PROJECT_NOT_FOUND: "importProjectMissing",
  INVALID_NAME: "importNameInvalid",
  ARCHIVE_REQUIRED: "importArchiveRequired",
  ARCHIVE_TOO_LARGE: "importArchiveLarge",
  DUPLICATE_ARCHIVE: "importDuplicateArchive",
  IMPORT_FAILED: "importFailed",
};

export function datasetImportErrorKey(code: unknown): MessageKey {
  return typeof code === "string" && Object.hasOwn(errors, code) ? errors[code] : "importFailed";
}
