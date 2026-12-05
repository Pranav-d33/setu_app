import { login } from "@/lib/auth";
import { fileEvidence } from "@/lib/praman";
import { errorResponse } from "@/lib/http";
import { parseEvidenceForm } from "@/lib/form";

// No login needed. A witness may give their Praman user name and password to keep a copy in
// their wallet; their identity is still withheld from everyone by the disclosure policy.
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const parsed = await parseEvidenceForm(form);
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: parsed.status });
    let submitterKey: string | undefined;
    const username = String(form.get("username") ?? "").trim();
    if (username) {
      const id = await login("people", username, String(form.get("password") ?? ""));
      if (!id) return Response.json({ error: "That Praman ID or password is wrong. Leave both blank to stay fully anonymous." }, { status: 401 });
      submitterKey = id.key;
    }
    const ev = await fileEvidence({ ...parsed, submitterKey, hideIdentity: true });
    return Response.json({ evidence: { id: ev.id, evidence_id: ev.evidence_id, receipt: ev.credential_id, hash: ev.claims.documents_hash } });
  } catch (e) {
    return errorResponse(e);
  }
}
