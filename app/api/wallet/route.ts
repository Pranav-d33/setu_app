import { requireRole } from "@/lib/auth";
import { wallet } from "@/lib/praman";
import { errorResponse } from "@/lib/http";

export async function GET(req: Request) {
  try {
    const s = await requireRole(req, "people");
    return Response.json(await wallet(s.id.key));
  } catch (e) {
    return errorResponse(e);
  }
}
