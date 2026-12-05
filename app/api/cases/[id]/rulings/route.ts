import { requireRole, sessionOf } from "@/lib/auth";
import { issueRuling, rulingsFor } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  if (!(await sessionOf(req))) return Response.json({ error: "Please log in" }, { status: 401 });
  return Response.json({ rulings: await rulingsFor((await ctx.params).id) });
}

// { decisions: [{ evidence_id, decision }], order_text } — court only.
export async function POST(req: Request, ctx: Ctx) {
  try {
    const s = await requireRole(req, "court");
    const b = await req.json();
    const decisions = Array.isArray(b.decisions) ? b.decisions.map((d: { evidence_id: string; decision: string }) => ({ evidence_id: String(d.evidence_id), decision: String(d.decision) })) : [];
    const text = String(b.order_text ?? "").trim().slice(0, 4000);
    if (!text) return Response.json({ error: "Write the order (reasons) before signing it" }, { status: 400 });
    return Response.json({ ruling: await issueRuling(s.id.key, (await ctx.params).id, decisions, text) });
  } catch (e) {
    return errorResponse(e);
  }
}
