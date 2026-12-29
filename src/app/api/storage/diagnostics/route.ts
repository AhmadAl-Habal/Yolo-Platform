import { managementAccess } from "@/server/management/access";
import { storageAreasUsage, storageDiagnostics } from "@/server/storage/diagnostics";

// Both views are read-only. Listing file counts never requires a reference scan.
export async function GET(request: Request) {
  const access = await managementAccess(request);
  if (access.error) return access.error;
  try {
    const headers = { "Cache-Control": "private, no-store" };
    if (new URL(request.url).searchParams.get("scope") === "usage") {
      return Response.json({ areas: await storageAreasUsage() }, { headers });
    }
    const { areas, missingEntries, potentialOrphans, dryRun } = await storageDiagnostics();
    return Response.json({ areas, missingEntries, potentialOrphans, dryRun }, { headers });
  } catch {
    return Response.json({ code: "STORAGE_SCAN_FAILED" }, { status: 500 });
  }
}
