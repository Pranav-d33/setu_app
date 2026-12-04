import { fileFor } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

// Serves an evidence or judgment file by CID (IPFS or the local mock store).
export async function GET(_req: Request, ctx: { params: Promise<{ cid: string }> }) {
  try {
    const buf = await fileFor((await ctx.params).cid);
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    return errorResponse(e);
  }
}
