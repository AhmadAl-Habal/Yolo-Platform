import { translate, type Locale, type MessageKey } from "@/lib/i18n";

const issueKeys: Record<string, MessageKey> = {
  "REVALIDATION_FAILED": "datasetRevalidationFailed",
  "DATA_YAML_NOT_AT_ROOT": "yoloDataYamlNotAtRoot",
  "MISSING_SPLIT_CONFIG": "yoloMissingSplitConfig",
  "UNSAFE_CONFIG_PATH": "yoloUnsafeConfigPath",
  "MISSING_SPLIT_DIRECTORY": "yoloMissingSplitDirectory",
  "DUPLICATE_SPLIT_PATH": "yoloDuplicateSplitPath",
  "ARCHIVE_TOO_LARGE": "yoloArchiveTooLarge",
  ARCHIVE_INCOMPLETE: "zipArchiveIncomplete",
  ARCHIVE_ENCODING: "zipArchiveEncoding",
  ARCHIVE_METHOD: "zipArchiveMethod",
  ARCHIVE_DAMAGED: "zipArchiveDamaged",
  MULTIPLE_CONFIGS: "zipMultipleConfigs",
  UPLOAD_INCOMPLETE: "zipUploadIncomplete",
  DATASET_PERMISSION: "zipDatasetPermission",
  DATASET_DISK_FULL: "zipDatasetDiskFull",
  DATASET_PATH_LENGTH: "zipDatasetPathLength",
  "INVALID_ARCHIVE": "yoloInvalidArchive",
  "TOO_MANY_FILES": "yoloTooManyFiles",
  "UNSAFE_PATH": "yoloUnsafePath",
  "DUPLICATE_PATH": "yoloDuplicatePath",
  "EXPANDED_TOO_LARGE": "yoloExpandedTooLarge",
  "MISSING_DATA_YAML": "yoloMissingDataYaml",
  "INVALID_DATA_YAML": "yoloInvalidDataYaml",
  "MISSING_CLASS_NAMES": "yoloMissingClassNames",
  "CLASS_COUNT_MISMATCH": "yoloClassCountMismatch",
  "CORRUPTED_IMAGE": "yoloCorruptedImage",
  "MISSING_LABEL": "yoloMissingLabel",
  "MALFORMED_ANNOTATION": "yoloMalformedAnnotation",
  "INVALID_CLASS_ID": "yoloInvalidClassId",
  "INVALID_BOX": "yoloInvalidBox",
  "NO_IMAGES": "yoloNoImages",
  "MISSING_SPLIT": "yoloMissingSplit"
};

export function datasetIssueCodes(): string[] { return Object.keys(issueKeys); }

export function datasetIssueText(locale: Locale, code: string | undefined, _fallback: string): string {
  void _fallback; // Retained for existing callers; untrusted legacy text is not displayed.
  return translate(locale, code && Object.hasOwn(issueKeys, code) ? issueKeys[code] : "datasetLegacyIssueSafe");
}

/** Show only relative paths within a dataset; never expose an absolute or traversal path. */
export function safeDatasetIssuePath(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > 1024 || /[\u0000-\u001f\u007f:]/.test(value)) return null;
  const normalized = value.replaceAll("\\", "/");
  if (normalized.startsWith("/") || normalized.split("/").some((part) => part === "..")) return null;
  return normalized;
}

export function safeDatasetIssueCode(value: unknown): string | null {
  return typeof value === "string" && Object.hasOwn(issueKeys, value) ? value : null;
}
