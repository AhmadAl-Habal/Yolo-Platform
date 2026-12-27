/** Keep persisted worker diagnostics intact while avoiding arbitrary exception text in job summaries. */
export function publicJobError(error: string | null | undefined): string | null {
  return error ? "The AI engine reported a job failure. Review the local engine logs." : null;
}
export function publicEngineJob<T extends { error?: string | null }>(engine: T): T {
  return { ...engine, error: publicJobError(engine.error) };
}
