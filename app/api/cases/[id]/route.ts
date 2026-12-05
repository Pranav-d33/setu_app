import { requireRole } from "@/lib/auth";
import { caseDetail, setCaseStatus, verifyCase } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    await requireRole(req);
    return Response.json({ case: await caseDetail((await ctx.params).id) });
  } catch (e) {
    return errorResponse(e);
  }
}

// { action: "verify" } (anyone signed in) | { action: "status", status } (court)
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const b = await req.json();
    if (b.action === "verify") {
      await requireRole(req);
      await verifyCase(id);
    } else if (b.action === "status") {
      const s = await requireRole(req, "court");
      await setCaseStatus(s.id.key, id, String(b.status));
    } else return Response.json({ error: "Unknown action" }, { status: 400 });
    return Response.json({ case: await caseDetail(id) });
  } catch (e) {
    return errorResponse(e);
  }
}
