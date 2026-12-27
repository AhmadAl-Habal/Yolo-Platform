import type { ReactNode } from "react";
import { CircleDashed } from "lucide-react";

export function EmptyState({ title, description, action }: { title: ReactNode; description: ReactNode; action?: ReactNode }) {
  return <div className="rounded-xl border border-dashed bg-card px-5 py-8 text-center"><CircleDashed size={24} className="mx-auto text-muted"/><h2 className="mt-3 text-sm font-semibold">{title}</h2><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted">{description}</p>{action && <div className="mt-4">{action}</div>}</div>;
}
