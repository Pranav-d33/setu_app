import { resetDemo } from "@/lib/praman";
import { setSimulateDown } from "@/lib/sethu";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";

// Clears local demo state. Credentials already issued on Sethu stay there.
export async function POST(req: Request) {
  try {
    await requireRole(req, "agency", "court");
    await setSimulateDown(false);
    await resetDemo();
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
