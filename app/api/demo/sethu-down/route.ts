import { isSimulatingDown, setSimulateDown } from "@/lib/sethu";
import { logEvent } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { errorResponse } from "@/lib/http";

export async function GET() {
  return Response.json({ down: await isSimulatingDown() });
}

export async function POST(req: Request) {
  try {
    await requireRole(req, "agency", "court");
  } catch (e) {
    return errorResponse(e);
  }
  const { down } = await req.json();
  await setSimulateDown(!!down);
  await logEvent({ actor: "sethu", type: "outage", ok: !down, summary: down ? "Sethu outage simulated" : "Sethu back online" });
  return Response.json({ down: await isSimulatingDown() });
}
