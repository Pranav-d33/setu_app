import { requireRole, sessionOf } from "@/lib/auth";
import { evidenceFor, fileEvidence } from "@/lib/praman";
import { errorResponse } from "@/lib/http";
import { parseEvidenceForm } from "@/lib/form";

// Each viewer gets the evidence as their audience may see it (policy-driven presentations).
export async function GET(req: Request) {
  try {
    const s = await sessionOf(req);
    const caseId = new URL(req.url).searchParams.get("case") ?? undefined;
    return Response.json({ evidence: await evidenceFor(caseId, s?.id.key) });
  } catch (e) {
    return errorResponse(e);
  }
}

// Multipart. People and agencies file evidence.
export async function POST(req: Request) {
  try {
    const s = await requireRole(req, "people", "agency");
    const form = await req.formData();
    const parsed = await parseEvidenceForm(form);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: parsed.status });
    const ev = await fileEvidence({
      ...parsed,
      agencyKey: s.kind === "agency" ? s.id.key : undefined,
      submitterKey: s.kind === "people" ? s.id.key : undefined,
      hideIdentity: s.kind === "people" && form.get("hide_identity") === "on",
    });
    return Response.json({ evidence: { id: ev.id, evidence_id: ev.evidence_id, anonymous: ev.anonymous } });
  } catch (e) {
    return errorResponse(e);
  }
}
