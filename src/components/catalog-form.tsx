"use client";
import { useFeature, useKnowledgeEnabled } from "@/components/optional-features";
import { useLanguage } from "@/components/language-provider";
import { formatCount, type MessageKey } from "@/lib/i18n";
import { knowledgeFieldType } from "@/lib/i18n-knowledge";
import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { uploadFormData } from "@/lib/upload";
type Project = { id: string; name: string };
type Kind = "model" | "images" | "class" | "source" | "field";
const labels: Record<Kind, MessageKey> = { model: "catalogModel", images: "catalogImages", class: "catalogClass", source: "catalogSource", field: "catalogField" };
const stages: Record<string, MessageKey> = { "Uploading files": "catalogUploading", Saving: "catalogSaving", "Processing files": "catalogProcessing", Complete: "catalogComplete", Failed: "catalogFailed" };
const input = "mt-1 w-full rounded-md border bg-background p-2";
type UploadSource = { id: string; projectId: string; name: string };
export function CatalogForm({ projects, kind, uploadSources = [] }: { projects: Project[]; kind: Kind; uploadSources?: UploadSource[] }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const knowledge = useKnowledgeEnabled();
  const sources = useFeature("sources");
  const [uploadProject, setUploadProject] = useState("");
  const [busy, setBusy] = useState(false), locked = useRef(false);
  const [message, setMessage] = useState(""), [stage, setStage] = useState(""), [progress, setProgress] = useState<number | null>(null);
  const [counts, setCounts] = useState<{ added: number; duplicates: number; rejected: number } | null>(null);
  const [fieldCodes, setFieldCodes] = useState<Record<string, string>>({}), [fieldMax, setFieldMax] = useState<Record<string, number>>({});
  const [fields, setFields] = useState<Record<string, string>>({});
  if ((kind === "source" && !sources) || (kind === "field" && !knowledge)) return null;
  const model = kind === "model", images = kind === "images", field = kind === "field";
  async function submit(data: FormData) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setMessage(""); setFields({}); setFieldCodes({}); setFieldMax({}); setProgress(null); setCounts(null); data.set("kind", kind);
    try {
      const projectId = String(data.get("projectId") ?? "");
      if (!projectId) throw new Error("Choose a project first.");
      const artifact = data.get("artifact");
      const hasFile = images || (model && artifact instanceof File && artifact.size > 0);
      setStage(hasFile ? "Uploading files" : "Saving");
      const response = await uploadFormData(`/api/projects/${projectId}/catalog`, data, { onProgress: hasFile ? setProgress : undefined, onUploaded: () => setStage(hasFile ? "Processing files" : "Saving") });
      const value = response.body as { error?: string; fields?: Record<string, string>; fieldCodes?: Record<string, string>; fieldMax?: Record<string, number> } | unknown[];
      if (!response.ok) { if (!Array.isArray(value)) { setFields(value.fields ?? {}); setFieldCodes(value.fieldCodes ?? {}); setFieldMax(value.fieldMax ?? {}); } throw new Error("SAVE_FAILED"); }
      if (images) {
        const added = Array.isArray(value) ? value.length : 0;
        const duplicates = Number(response.headers.get("x-duplicate-count") ?? 0), rejected = Number(response.headers.get("x-rejected-count") ?? 0);
        setCounts({ added, duplicates, rejected });
      } else setMessage("saved");
      setStage("Complete");
      router.refresh();
    } catch { setMessage("failed"); setStage("Failed"); }
    finally { locked.current = false; setBusy(false); }
  }
  function fieldMessage(fieldName: string) { const code = fieldCodes[fieldName]; if (code === "LENGTH" && fieldMax[fieldName]) return `${t("catalogLengthStart")} ${formatCount(fieldMax[fieldName], locale)} ${t("catalogLengthEnd")}`; if (code === "DUPLICATE") return t("catalogDuplicate"); if (code === "TYPE_INVALID") return t("catalogTypeInvalid"); if (code === "FORMAT_INVALID") return t("catalogFormatInvalid"); if (code === "SOURCE_INVALID") return t("catalogSourceInvalid"); return t("catalogReviewField"); }
  return <form action={submit} className="max-w-xl space-y-4 rounded-xl border bg-card p-5 shadow-sm"><h2 className="font-semibold">{t(labels[kind])}</h2>
    <label className="block text-sm font-medium">{t("uiProject")}<select name="projectId" required className={input} value={images ? uploadProject : undefined} onChange={images ? event => setUploadProject(event.target.value) : undefined}><option value="">{t("datasetChooseProject")}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    {images ? <>
      {sources && <label className="block text-sm font-medium">{t("uploadSource")}
        <select key={uploadProject} className={input} name="sourceId" disabled={!uploadProject} aria-invalid={!!fields.sourceId}>
          <option value="">{t("uploadNoSource")}</option>
          {uploadSources.filter(source => source.projectId === uploadProject).map(source =>
            <option key={source.id} value={source.id}>{source.name}</option>)}
        </select>
        {fields.sourceId && <span role="alert" className="mt-1 block text-sm text-red-600">{fieldMessage("sourceId")}</span>}
      </label>}
      <label className="block text-sm font-medium">{t("catalogBatch")}<input name="batchName" className={input}/></label><FileDropzone name="images" label={t("labelImages")} hint={t("catalogImageHint")} accept="image/png,image/jpeg,image/webp,image/bmp" multiple maxBytes={25 * 1024 * 1024}/></> : <>
      {model && <><label className="block text-sm font-medium">{t("catalogModelName")}<input required name="name" aria-invalid={!!fields.name} className={input}/>{fields.name && <span className="mt-1 block text-xs text-red-600">{fieldMessage("name")}</span>}</label><label className="block text-sm font-medium">{t("uiVersion")}<input required name="version" aria-invalid={!!fields.version} className={input}/>{fields.version && <span className="mt-1 block text-xs text-red-600">{fieldMessage("version")}</span>}</label><label className="block text-sm font-medium">{t("catalogFormat")}<select name="format" aria-invalid={!!fields.format} className={input}><option value="PYTORCH">PyTorch</option><option value="ONNX">ONNX</option><option value="OPENVINO">OpenVINO</option></select>{fields.format && <span className="mt-1 block text-xs text-red-600">{fieldMessage("format")}</span>}</label><FileDropzone name="artifact" label={t("catalogArtifact")} hint={t("catalogArtifactHint")} accept=".pt,.pth,.onnx,.xml,.bin" required={false}/></>}
      {kind === "class" && <><label className="block text-sm font-medium">{t("catalogClassName")}<input required name="name" aria-invalid={!!fields.name} className={input}/>{fields.name && <span className="mt-1 block text-xs text-red-600">{fieldMessage("name")}</span>}</label><p className="text-xs text-muted">{t("catalogClassHelp")}</p></>}
      {kind === "source" && <label className="block text-sm font-medium">{t("catalogSourceName")}<input required name="name" aria-invalid={!!fields.name} className={input}/>{fields.name && <span className="mt-1 block text-xs text-red-600">{fieldMessage("name")}</span>}</label>}
      {field && <><label className="block text-sm font-medium">{t("catalogFieldKey")}<input required name="key" aria-invalid={!!fields.key} className={input}/>{fields.key && <span className="mt-1 block text-xs text-red-600">{fieldMessage("key")}</span>}</label><label className="block text-sm font-medium">{t("catalogLabel")}<input required name="label" aria-invalid={!!fields.label} className={input}/>{fields.label && <span className="mt-1 block text-xs text-red-600">{fieldMessage("label")}</span>}</label><label className="block text-sm font-medium">{t("catalogType")}<select name="type" aria-invalid={!!fields.type} className={input}><option value="TEXT">{knowledgeFieldType(locale, "TEXT")}</option><option value="NUMBER">{knowledgeFieldType(locale, "NUMBER")}</option><option value="BOOLEAN">{knowledgeFieldType(locale, "BOOLEAN")}</option><option value="SELECT">{knowledgeFieldType(locale, "SELECT")}</option></select>{fields.type && <span className="mt-1 block text-xs text-red-600">{fieldMessage("type")}</span>}</label></>}
    </>}
    <Button disabled={busy || projects.length === 0}>{busy && <LoaderCircle size={16} className="animate-spin"/>}{busy ? t("working") : t(labels[kind])}</Button>
    {stage && <div role="status" className="text-sm"><p>{t(stages[stage])}{busy && stage === "Uploading files" && progress !== null ? ` · ${progress}%` : ""}</p>{busy && stage === "Uploading files" && progress !== null && <progress className="w-full" value={progress} max={100}/>}</div>}
    {counts && <p role="status" className="text-sm text-muted">{formatCount(counts.added, locale)} {t(counts.added === 1 ? "catalogOneAdded" : "catalogAdded")} · {formatCount(counts.duplicates, locale)} {t(counts.duplicates === 1 ? "catalogOneDuplicate" : "catalogDuplicates")} · {formatCount(counts.rejected, locale)} {t(counts.rejected === 1 ? "catalogOneRejected" : "catalogRejected")}</p>}{message && (stage === "Failed" ? <div role="alert" className="text-sm text-red-600"><p>{t("catalogSaveFailed")}</p></div> : <p role="status" className="text-sm text-muted">{t("catalogSaved")}</p>)}
  </form>;
}
