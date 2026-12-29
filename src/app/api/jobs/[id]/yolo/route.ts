import { managementAccess } from "@/server/management/access";
import { ExportProblem, predictionZip } from "@/server/exports/yolo";

export async function GET(request: Request, {params}: {params: Promise<{id:string}>}) {
  const access = await managementAccess(request);
  if (access.error) return access.error;
  try {
    const {archive,counts} = await predictionZip((await params).id, new URL(request.url).searchParams.get("test")==="1", request.signal);
    return new Response(archive.stream(), { headers: {
      "Content-Type":"application/zip", "Content-Length":String(archive.size),
      "Content-Disposition": 'attachment; filename="prediction-labels.zip"',
      "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff",
      "X-Yolo-Counts":JSON.stringify(counts),
    } });
  } catch (error) {
    if (error instanceof ExportProblem) return Response.json({code:error.code}, {
      status: error.code === "RESULT_UNAVAILABLE" ? 404 : error.code === "EXPORT_TOO_LARGE" ? 413 : 422,
    });
    console.error("Prediction export failed", { type: error instanceof Error ? error.name : "unknown" });
    return Response.json({code:"EXPORT_FAILED"}, {status:500});
  }
}
