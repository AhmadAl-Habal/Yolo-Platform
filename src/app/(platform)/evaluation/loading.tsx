export default function Loading() {
  return <div className="space-y-5" role="status" aria-label="Loading evaluation dashboard"><div className="h-7 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800"/><div className="h-20 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800"/>)}</div><span className="sr-only">Loading saved evaluation data…</span></div>;
}
