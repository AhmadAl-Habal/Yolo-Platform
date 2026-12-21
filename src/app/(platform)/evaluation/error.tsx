"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="rounded-xl border bg-card p-8"><h1 className="text-lg font-semibold">Evaluation could not be loaded</h1><p className="mt-2 text-sm text-muted">The saved model or evaluation records could not be read. Try again after checking local storage.</p><Button className="mt-4" onClick={reset}>Try again</Button></div>;
}
