import { publicView } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

// Public, no login: a selective-disclosure presentation of the latest Case credential.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    return Response.json({ view: await publicView((await ctx.params).id) });
  } catch (e) {
    return errorResponse(e);
  }
}
