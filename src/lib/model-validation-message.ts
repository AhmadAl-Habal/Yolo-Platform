import { jobErrorMessageKey } from "@/lib/job-validation-message";
import type { MessageKey } from "@/lib/i18n";

export function modelValidationMessageKey(code: unknown): MessageKey | null {
  switch (code) {
    case "ADMIN_REQUIRED": return "modelAdminRequired";
    case "CHECKSUM_REQUIRED": return "modelChecksumRequired";
    case "MODEL_CONFIRM_REQUIRED": return "modelConfirmRequired";
    case "MODEL_EXPORT_FAILED": return "modelExportFailed";
    case "MODEL_EXPORT_UNTRUSTED": return "modelExportUntrusted";
    case "MODEL_UNVERIFIED": return "readinessUnverified";
    case "MODEL_NOT_VALIDATED": return "readinessNotValidated";
    case "MODEL_INCOMPATIBLE": return "readinessIncompatible";
    case "MODEL_ARTIFACT_MISSING": return "readinessArtifactMissing";
    case "MODEL_MANIFEST_INVALID": return "readinessManifestInvalid";
    case "CHECKPOINT_PATH_INVALID": return "checkpointPathInvalid";
    case "CHECKPOINT_CHECKSUM_MISMATCH": return "checkpointChecksumMismatch";
    case "CHECKPOINT_TRUST_FAILED": return "checkpointTrustFailed";
    case "CHECKPOINT_ENGINE_REJECTED": return "checkpointEngineRejected";
    case "CHECKPOINT_VALIDATION_FAILED": return "checkpointValidationFailed";
    case "PACKAGE_ZIP_INVALID": return "packageZipInvalid";
    case "PACKAGE_TOO_LARGE": return "packageTooLarge";
    case "PACKAGE_ENTRIES_INVALID": return "packageEntriesInvalid";
    case "PACKAGE_DUPLICATE_PATHS": return "packageDuplicatePaths";
    case "PACKAGE_MANIFEST_INVALID": return "packageManifestInvalid";
    case "PACKAGE_ARTIFACTS_INCOMPLETE": return "packageArtifactsIncomplete";
    case "PACKAGE_PATH_INVALID": return "packagePathInvalid";
    case "PACKAGE_ARTIFACT_MISSING": return "packageArtifactMissing";
    case "PACKAGE_CHECKSUM_MISMATCH": return "packageChecksumMismatch";
    case "PROJECT_UNAVAILABLE": return "jobProjectUnavailable";
    case "PACKAGE_INPUT_INVALID": return "modelPackageInputInvalid";
    case "PACKAGE_INVALID": return "modelPackageInvalid";
    case "MODEL_DUPLICATE": return "modelDuplicate";
    case "MODEL_INPUT_INVALID": return "modelInputInvalid";
    case "MODEL_NOT_FOUND": return "modelNotFound";
    case "MODEL_REFERENCED": return "modelReferenced";
    default: return jobErrorMessageKey(code);
  }
}
