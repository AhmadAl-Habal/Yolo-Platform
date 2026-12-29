"use client";

import { useState } from "react";
import { Check, Copy, FolderTree } from "lucide-react";
import { exampleLabel, exampleTree, exampleYaml } from "@/lib/dataset-guide";
import { useLanguage } from "./language-provider";
import { InfoTooltip } from "./ui/info-tooltip";
import { Button } from "./ui/button";

export function DatasetFormatGuide() {
  const { t } = useLanguage();
  const [includeTest, setIncludeTest] = useState(true);
  const [copy, setCopy] = useState<"busy" | "ok" | "error" | null>(null);
  const [roboflow,setRoboflow] = useState(false);
  const yaml = exampleYaml(includeTest,roboflow);
  async function copyConfig() {
    setCopy("busy");
    try { await navigator.clipboard.writeText(yaml); setCopy("ok"); }
    catch { setCopy("error"); }
  }
  return <aside aria-labelledby="dataset-format" className="@container min-w-0 space-y-3 rounded-xl border bg-card p-4 text-sm leading-5 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="dataset-format" className="flex items-center gap-2 text-base font-semibold"><FolderTree className="text-accent" size={18}/>{t("formatGuide")}</h2>
      <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={includeTest} disabled={copy === "busy"}
        onChange={event => { setIncludeTest(event.target.checked); setCopy(null); }}/>{t("formatOptionalTest")}</label>
    </div>
    <p className="text-muted">{t("formatRequired")} {t("differentSplitImages")}</p>
    <div role="group" aria-label={t("guideFormat")} className="flex flex-wrap gap-2">
      {[false,true].map(value=><Button key={String(value)} type="button" disabled={copy==="busy"}
        aria-pressed={value===roboflow} variant={value===roboflow?"default":"outline"}
        onClick={()=>{setRoboflow(value);setCopy(null);}}>{value ? "Roboflow" : t("guideStandard")}</Button>)}
    </div>
    {roboflow && <p className="text-xs leading-5 text-muted">{t("guideRobo")}</p>}
    <div className="grid gap-2 @min-[390px]:grid-cols-2">
      <pre dir="ltr" className="overflow-x-auto rounded-lg bg-background p-3 text-xs leading-5"><code>{exampleTree(includeTest)}</code></pre>
      <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-background p-3">
        <pre dir="ltr" className="overflow-x-auto text-xs leading-5"><code>{yaml}</code></pre>
        <Button type="button" className="mt-auto" variant="outline" disabled={copy === "busy"} onClick={copyConfig}>
          {copy === "ok" ? <Check size={15}/> : <Copy size={15}/>}{t("copyYaml")}
        </Button>
        <span role="status" className="text-xs empty:hidden">{copy === "ok" ? t("yamlCopied") : copy === "error" ? t("yamlCopyHelp") : ""}</span>
      </div>
    </div>
    <div className="space-y-1.5">
      <p className="font-medium">{t("formatPair")}</p>
      <p dir="ltr" className="flex flex-wrap gap-2 font-mono text-xs"><span>images/image_01.jpg</span> ↔ <span>labels/image_01.txt</span></p>
      <code dir="ltr" className="inline-block rounded-md bg-blue-50 px-2 py-1 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">{exampleLabel}</code>
      <p className="text-muted">{t("formatValues")}</p>
    </div>
    <p className="border-t pt-3 text-xs leading-5 text-muted">{t("formatLimits")}</p>
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      <span>{t("uiDataset")} <InfoTooltip term="dataset"/></span><span>{t("datasetAnnotations")} <InfoTooltip term="annotation"/></span>
      <span>{t("datasetSplitTrain")} <InfoTooltip term="train"/></span><span>{t("datasetSplitValidation")} <InfoTooltip term="validation"/></span><span>{t("uiHeldOutTest")} <InfoTooltip term="heldOutTest"/></span>
    </div>
  </aside>;
}
