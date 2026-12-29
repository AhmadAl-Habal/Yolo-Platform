"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { cudaHint } from "@/lib/hardware-hints";
import { defaultPredictionDevice } from "@/lib/model-prediction";

type Device = "cpu" | "cuda";
type Hardware = { type: string; available: boolean; memoryBytes?: number; name: string };
type Status = { state: "checking" | "ready" | "offline"; cuda: boolean | null; names: string; memoryBytes?: number; cudaIssue?: string | null };
const checking: Status = { state: "checking", cuda: null, names: "" };

export function useComputeDevice(initial: Device | null = null) {
  const [choice, choose] = useState<Device | null>(initial);
  const [status, setStatus] = useState(checking);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/engine/status", { cache: "no-store" }).then(async response => {
      const value = await response.json();
      if (!active) return;
      const devices: Hardware[] | undefined = value.hardware?.devices;
      const ready = response.ok && value.health?.status === "ready";
      setStatus({
        state: ready ? "ready" : "offline",
        cuda: ready && devices ? devices.some(d => d.type === "cuda" && d.available) : null,
        memoryBytes: ready ? devices?.find(d => d.type === "cuda" && d.available)?.memoryBytes : undefined,
        cudaIssue: value.hardware?.cudaIssue,
        names: devices?.filter(d => d.available).map(d => d.name).join(", ") ?? "",
      });
    }).catch(() => { if (active) setStatus({ ...checking, state: "offline" }); });
    return () => { active = false; };
  }, [attempt]);
  const device = choice === "cpu" ? "cpu" : defaultPredictionDevice(status.cuda);
  return { ...status, device, choose, retry() { setStatus(checking); setAttempt(n => n + 1); } };
}

export function ComputeDevice({ hardware, disabled }: { hardware: ReturnType<typeof useComputeDevice>; disabled?: boolean }) {
  const { t } = useLanguage();
  const { device, choose, cuda, state, retry } = hardware;
  return <div className="min-w-0 text-sm">
    <label className="block">{t("uiDevice")}
      <select className="mt-1 w-full rounded-md border bg-background p-2" value={device}
        disabled={disabled || state === "checking"} onChange={event => choose(event.target.value as Device)}>
        <option value="cpu">CPU</option>
        <option value="cuda" disabled={!cuda}>NVIDIA CUDA{!cuda && ` (${t(cuda === null ? "quickAvailabilityUnknown" : "unavailable")})`}</option>
      </select>
    </label>
    <p className="mt-1 text-xs text-muted">{t(state === "checking" ? "checkingEngine" : state === "offline" ? "reasonOffline" : cuda === null ? "predictionHardwareUnknown" : cuda ? "predictionCudaAvailable" : cudaHint(hardware.cudaIssue))}
      {state !== "checking" && !cuda && <button type="button" className="ms-2 underline" onClick={retry}>{t("retryConnection")}</button>}
    </p>
  </div>;
}
