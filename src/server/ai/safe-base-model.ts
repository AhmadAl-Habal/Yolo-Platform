/** Do not forward unstructured engine download errors or notes to a browser. */
export function safeBaseModel<T extends { error?: string; note?: string }>(model: T): T {
  return { ...model, error: model.error ? "The base-model action failed. Check the local engine logs." : undefined, note: undefined };
}

/** Action responses are open-ended engine records; expose only the fields the UI uses. */
export function safeBaseModelAction(model: Record<string, unknown>): Record<string, unknown> {
  const value: Record<string, unknown> = {};
  const states = new Set(["not-installed", "downloading", "cancelling", "cancelled", "interrupted", "invalid", "installed", "failed"]);
  if (typeof model.state === "string" && states.has(model.state)) value.state = model.state;
  for (const key of ["progress", "downloadedBytes", "totalBytes", "localBytes", "bytes"]) if (typeof model[key] === "number" && Number.isFinite(model[key])) value[key] = model[key];
  if (model.source === "official-download" || model.source === "identified-existing-local") value.source = model.source;
  if (typeof model.sha256 === "string" && /^[a-f0-9]{64}$/.test(model.sha256)) value.sha256 = model.sha256;
  if (typeof model.error === "string" && model.error) value.error = "The base-model action failed. Check the local engine logs.";
  return value;
}
