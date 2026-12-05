import { requireRole } from "@/lib/auth";
import { caseDetail, deliverJudgment } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

const MAX = 5 * 1024 * 1024;

// Multipart: winner, file (the judgment document). Court only.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const s = await requireRole(req, "court");
    const form = await req.formData();
    const winner = form.get("winner");
    const file = form.get("file");
    if (winner !== "plaintiff" && winner !== "defendant") return Response.json({ error: "Choose who the judgment favours" }, { status: 400 });
    if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Attach the judgment document" }, { status: 400 });
    if (file.size > MAX) return Response.json({ error: "File too large (5 MB max)" }, { status: 413 });
    await deliverJudgment(s.id.key, id, winner, { buf: Buffer.from(await file.arrayBuffer()), name: file.name });
    return Response.json({ case: await caseDetail(id) });
  } catch (e) {
    return errorResponse(e);
  }
}
