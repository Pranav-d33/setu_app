import { requireRole } from "@/lib/auth";
import { evidenceFor, refile, replayEvidence, verifyEvidence } from "@/lib/praman";
import { getEvidence } from "@/lib/db";
import { tamperFile } from "@/lib/files";
import { getRecord } from "@/lib/vault";
import { errorResponse } from "@/lib/http";
import { parseEvidenceForm } from "@/lib/form";

// JSON { action: "verify" | "replay" | "tamper" } or multipart (action=refile) for a correction.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const s = await requireRole(req);
    if ((req.headers.get("content-type") ?? "").startsWith("multipart/")) {
      if (s.kind !== "agency") return Response.json({ error: "Only the signing agency re-files evidence" }, { status: 403 });
      const form = await req.formData();
      const parsed = await parseEvidenceForm(form, false);
      if ("error" in parsed) return Response.json({ error: parsed.error }, { status: parsed.status });
      const ev = await refile(id, s.id.key, parsed);
      return Response.json({ evidence: { id: ev.id, evidence_id: ev.evidence_id, version: ev.version } });
    }
    const b = await req.json();
    if (b.action === "verify") await verifyEvidence(id, s.id.key);
    else if (b.action === "replay") return Response.json({ replay: await replayEvidence(id) });
    else if (b.action === "tamper") {
      // Demo: someone alters the vault copy after filing; the re-hash in the audit view catches it.
      if (s.kind === "people") return Response.json({ error: "Not allowed" }, { status: 403 });
      const e = (await getEvidence()).find((x) => x.id === id);
      const rec = e && (await getRecord(e.evidence_id));
      if (!rec) return Response.json({ error: "Evidence not found" }, { status: 404 });
      await tamperFile(rec.file.cid);
    } else return Response.json({ error: "Unknown action" }, { status: 400 });
    const ev = (await evidenceFor(undefined, s.id.key)).find((x) => x.id === id);
    return Response.json({ evidence: ev });
  } catch (e) {
    return errorResponse(e);
  }
}
