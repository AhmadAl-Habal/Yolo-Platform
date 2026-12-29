"use client";

import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { Button } from "@/components/ui/button";
import { jobErrorMessageKey } from "@/lib/job-validation-message";
import type { MessageKey } from "@/lib/i18n";

// Display only. Keep readable progress frames and CRLF lines, strip terminal commands.
// Also handles a partially received escape sequence at the end of a live chunk.
export function readableLog(raw: string) {
  let text = "";
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 27 || code === 155 || code === 157) {
      const command = code === 27 ? raw[++i] : code === 155 ? "[" : "]";
      if (command === "[") {
        while (++i < raw.length && !/[@-~]/.test(raw[i])) {
          if (raw[i] === "\n") { text += "\n"; break; }
        }
      } else if (command === "]") {
        while (++i < raw.length) {
          if (raw.charCodeAt(i) === 7 || raw.charCodeAt(i) === 156) break;
          if (raw.charCodeAt(i) === 27 && raw[i + 1] === "\\") { i++; break; }
          if (raw[i] === "\n") { text += "\n"; break; }
        }
      }
    } else if (code === 13) {
      if (raw[i + 1] !== "\n") text += "\n";
    } else if (code === 8) {
      if (!text.endsWith("\n")) text = text.slice(0, -1);
    } else if (code === 9 || code === 10 || (code >= 32 && (code < 127 || code > 159))) text += raw[i];
  }
  return text.replace(/\n{3,}/g, "\n\n").trimEnd();
}

export function LogOutput({ text, label }: { text: string; label: string }) {
  const { t } = useLanguage();
  const display = useMemo(() => readableLog(text), [text]);
  if (!display) return <p className="mt-2 text-sm text-muted">{t("jobNoOutput")}</p>;
  return <pre dir="ltr" tabIndex={0} aria-label={label}
    className="mt-2 max-h-80 min-w-0 max-w-full overflow-auto overscroll-contain whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-start font-mono text-xs leading-5 text-slate-100 [overflow-anchor:none] [overflow-wrap:anywhere]">{display}</pre>;
}

type Result = { files: [string, string][] } | { error: MessageKey };
function HistoryLog({ id }: { id: string }) {
  const { t } = useLanguage();
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const response = await fetch(`/api/jobs/${id}/logs`, { cache: "no-store", signal });
        const data = await response.json();
        if (signal.aborted) return;
        if (!response.ok) { setResult({ error: jobErrorMessageKey(data.code) ?? "historyLogsFailed" }); return; }
        const files = Object.entries(data.files ?? {}).filter((entry): entry is [string, string] =>
          typeof entry[1] === "string" && !!entry[1].trim());
        files.sort(([a], [b]) => Number(b === "worker.log") - Number(a === "worker.log"));
        setResult({ files });
      } catch { if (!signal.aborted) setResult({ error: "historyLogsFailed" }); }
    }
    void load();
    return () => controller.abort();
  }, [id]);
  if (!result) return <p role="status">{t("logsLoading")}</p>;
  if ("error" in result) return <p role="alert" className="text-red-700 dark:text-red-300">{t(result.error)}</p>;
  if (!result.files.length) return <p role="status">{t("historyNoLogs")}</p>;
  return <LogOutput label={t("historyLogs")} text={result.files.map(([name, body]) => name + "\n" + body).join("\n\n")}/>;
}

export function JobLogToggle({ id, children }: { id: string; children?: React.ReactNode }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return <>
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {children}
      <Button type="button" variant="outline" aria-expanded={open} aria-controls={"log-" + id}
        onClick={() => setOpen(previous => !previous)}>{t(open ? "hideJobLogs" : "historyLogs")}</Button>
    </div>
    <div id={"log-" + id} hidden={!open} className="mt-3 min-w-0 text-sm text-muted">
      {open && <HistoryLog key={id} id={id}/>}
    </div>
  </>;
}
