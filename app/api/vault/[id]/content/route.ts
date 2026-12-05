import { requireRole } from "@/lib/auth";
import { vaultView } from "@/lib/praman";
import { readFile } from "@/lib/files";
import { errorResponse } from "@/lib/http";

// Raw content bytes, so the browser can re-hash them against the signed documents_hash.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const s = await requireRole(req);
    const rec = await vaultView((await ctx.params).id, s.id.key);
    const buf = await readFile(rec.file.cid);
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `inline; filename="${rec.file.name.replace(/"/g, "")}"`, "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    return errorResponse(e);
  }
}
