import { cudaHint, ocrHint } from "@/lib/hardware-hints";
import os from "node:os";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { aiEngine } from "@/server/ai/client";
import { db } from "@/server/db/client";
import { StorageScan } from "@/components/storage-scan";
import { diskCapacity } from "@/server/storage/diagnostics";
import { formatBytes } from "@/lib/model-presentation";
import { PageHeader } from "@/components/ui/page-header";
import { I18nCount, I18nText } from "@/components/language-provider";
import { StatusBadge } from "@/components/ui/status-badge";


export default async function Status() {
  const [health, jobs, capacity, database, migrations] = await Promise.all([
    aiEngine.health(), db.job.count(), diskCapacity(), db.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`.then(() => "Connected").catch(() => "Unavailable"),
    db.$queryRaw<Array<{ migration_name: string }>>`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`.catch(() => []),
  ]);
  let hardware: Awaited<ReturnType<typeof aiEngine.hardware>> | null = null;
  let engineSystem: Awaited<ReturnType<typeof aiEngine.systemInfo>> | null = null;
  if (health.status === "ready") [hardware, engineSystem] = await Promise.all([aiEngine.hardware().catch(() => null), aiEngine.systemInfo().catch(() => null)]);
  const availableMigrations = (await readdir(path.resolve("prisma/migrations"), { withFileTypes: true }).catch(() => [])).filter((item) => item.isDirectory()).map((item) => item.name);
  const pending = availableMigrations.filter((name) => !migrations.some((item) => item.migration_name === name));
  const cpu = os.cpus()[0]?.model;
  return <div className="space-y-6"><PageHeader section="System" title="System Status" sectionKey="system" titleKey="status" descriptionKey="statusDesc" description="Check whether the local AI engine, database, storage and compute devices are available."/><hr className="section-divider"/><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="aiEngine"/></h2><div className="mt-3 flex items-center gap-2"><StatusBadge status={health.status === "ready" ? "Connected" : "Disconnected"}/><span className="text-sm text-muted"><I18nText message="version"/> {health.version || <I18nText message="unavailable"/>}</span></div><details className="mt-3 text-sm text-muted"><summary><I18nText message="engineDetailsLabel"/></summary><p dir="ltr" className="mt-2 text-sm text-muted">Python {engineSystem?.python ?? <I18nText message="unavailable"/>} · PyTorch {engineSystem?.torch ?? <I18nText message="unavailable"/>} · Ultralytics {engineSystem?.ultralytics ?? <I18nText message="unavailable"/>}</p></details>{health.status !== "ready" && <p className="mt-2 text-sm text-muted"><I18nText message="startEngine"/> <code dir="ltr">npm run start:engine</code>.</p>}</section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="database"/></h2><p className="mt-3"><StatusBadge status={database}/></p><p className="mt-2 text-sm text-muted"><I18nCount value={migrations.length}/> <I18nText message="appliedMigrations"/> · <I18nCount value={pending.length}/> <I18nText message="pendingMigrations"/></p>{pending.length > 0 && <p className="mt-1 text-xs text-amber-600"><I18nText message="migrationHelp"/></p>}</section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="savedJobs"/></h2><p className="mt-3 text-2xl font-semibold tabular-nums"><I18nCount value={jobs}/></p><p className="text-sm text-muted"><I18nText message="jobRecords"/></p></section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="computer"/></h2><p className="mt-2 text-sm">{cpu ?? <I18nText message="unavailable"/>}</p><p className="text-sm text-muted"><I18nCount value={os.cpus().length}/> <I18nText message="logicalCpus"/> · {formatBytes(os.totalmem())} RAM</p><p className="mt-2 text-sm text-muted">CUDA {engineSystem ? engineSystem.cudaAvailable ? <><I18nText message="hardwareAvailable"/> · <I18nText message="runtime"/> {engineSystem.cudaRuntime ?? <I18nText message="unavailable"/>}</> : <I18nText message="hardwareUnavailable"/> : <I18nText message={health.status === "ready" ? "engineDetailsUnavailable" : "engineOfflineCuda"}/>}</p>{hardware?.devices.map((device) => <p key={`${device.type}-${device.name}`} className="text-sm text-muted"><bdi>{device.name}{device.memoryBytes ? ` · ${formatBytes(device.memoryBytes)}` : ""}</bdi>: {device.available ? <I18nText message="hardwareAvailable"/> : <I18nText message="hardwareUnavailable"/>}</p>)}
    {hardware?.cudaIssue && <p className="mt-2 text-sm"><I18nText message={cudaHint(hardware.cudaIssue)}/></p>}
    {hardware?.ocrBackend && <p className="mt-2 text-sm" dir="ltr">OCR · {hardware.ocrBackend}</p>}
    {hardware?.ocrIssues?.map(issue => <p key={issue} className="text-sm text-amber-700 dark:text-amber-300"><I18nText message={ocrHint(issue)}/></p>)}</section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold"><I18nText message="disk"/></h2><p className="mt-2 text-sm"><I18nText message="totalLabel"/> {capacity ? formatBytes(capacity.total) : <I18nText message="unavailable"/>} · <I18nText message="availableLabel"/> {capacity ? formatBytes(capacity.available) : <I18nText message="unavailable"/>}</p><p className="mt-1 text-xs text-muted"><I18nText message="diskCapacity"/></p></section></div><StorageScan/></div>;
}
