import { sessionOf } from "@/lib/auth";
import { caseCredentialFor, evidenceFor, rulingCredential } from "@/lib/praman";
import { getEvidence } from "@/lib/db";
import { errorResponse } from "@/lib/http";

// The artifact this viewer holds, for independent checking in the browser:
// ?kind=evidence&id=  |  ?kind=case&id=CASE&version=  |  ?kind=ruling&id=ORD-…
export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    const s = await sessionOf(req);
    const kind = q.get("kind");
    const id = q.get("id") ?? "";
    if (kind === "evidence") {
      const e = (await getEvidence()).find((x) => x.id === id);
      if (!e) return Response.json({ error: "Not found" }, { status: 404 });
      const view = (await evidenceFor(e.case_id, s?.id.key)).find((x) => x.id === id);
      if (!view?.artifact) return Response.json({ error: "Nothing to audit for this viewer" }, { status: 404 });
      return Response.json({ artifact: view.artifact, documents_hash: e.claims.documents_hash, metadata_hash: e.claims.metadata_hash, evidence_id: e.evidence_id, audience: view.audience, can_open_vault: s && (s.kind !== "people" || view.audience === "holder"), custody_asset: e.custody_asset });
    }
    if (!s) return Response.json({ error: "Please log in" }, { status: 401 });
    if (kind === "case") return Response.json({ artifact: await caseCredentialFor(id, s.id.key, Number(q.get("version")) || undefined) });
    if (kind === "ruling") return Response.json({ artifact: await rulingCredential(id) });
    return Response.json({ error: "Unknown kind" }, { status: 400 });
  } catch (e) {
    return errorResponse(e);
  }
}
