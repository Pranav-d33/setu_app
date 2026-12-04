import { requireRole } from "@/lib/auth";
import { evidenceFor, replayEvidence, ruleInadmissible, verifyEvidence } from "@/lib/praman";
import { getEvidence } from "@/lib/db";
import { tamperFile } from "@/lib/files";
import { errorResponse } from "@/lib/http";

// { action: "verify" | "inadmissible" | "replay" | "tamper" }
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const b = await req.json();
    const s = requireRole(req, "court", "agency");
    if (b.action === "verify") await verifyEvidence(id, s.id.key);
    else if (b.action === "inadmissible") {
      if (s.kind !== "court") return Response.json({ error: "Only a court rules on admissibility" }, { status: 403 });
      await ruleInadmissible(id, s.id.key);
    } else if (b.action === "replay") return Response.json({ replay: await replayEvidence(id) });
    else if (b.action === "tamper") {
      // Demo: someone alters the stored copy after filing; the court's re-hash catches it.
      const e = (await getEvidence()).find((x) => x.id === id);
      if (!e) return Response.json({ error: "Evidence not found" }, { status: 404 });
      await tamperFile(e.file.cid);
    } else return Response.json({ error: "Unknown action" }, { status: 400 });
    const ev = (await evidenceFor(undefined, s.id.key)).find((x) => x.id === id);
    return Response.json({ evidence: ev });
  } catch (e) {
    return errorResponse(e);
  }
}
