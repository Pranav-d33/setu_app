import { requireRole } from "@/lib/auth";
import { vaultView } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

// The government vault record: metadata, s.63 certificate, hash-chained custody log.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const s = await requireRole(req);
    return Response.json({ record: await vaultView((await ctx.params).id, s.id.key) });
  } catch (e) {
    return errorResponse(e);
  }
}
