import { requireRole } from "@/lib/auth";
import { evidenceFor, fileEvidence } from "@/lib/praman";
import { errorResponse } from "@/lib/http";
import { parseEvidenceForm } from "@/lib/form";

// Court and agency review evidence. Anonymous filers are never revealed here.
export async function GET(req: Request) {
  try {
    const s = requireRole(req, "court", "agency");
    const caseId = new URL(req.url).searchParams.get("case") ?? undefined;
    return Response.json({ evidence: await evidenceFor(caseId, s.id.key) });
  } catch (e) {
    return errorResponse(e);
  }
}

// Multipart: case_id, description, file, hide_identity. People and agencies.
export async function POST(req: Request) {
  try {
    const s = requireRole(req, "people", "agency");
    const form = await req.formData();
    const parsed = await parseEvidenceForm(form);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: parsed.status });
    const ev = await fileEvidence({
      ...parsed,
      agencyKey: s.kind === "agency" ? s.id.key : undefined,
      submitterKey: s.kind === "people" ? s.id.key : undefined,
      hideIdentity: s.kind === "people" && form.get("hide_identity") === "on",
    });
    return Response.json({ evidence: { id: ev.id, anonymous: ev.anonymous } });
  } catch (e) {
    return errorResponse(e);
  }
}
