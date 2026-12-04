import { isSimulatingDown, setSimulateDown } from "@/lib/sethu";
import { logEvent } from "@/lib/db";

export async function GET() {
  return Response.json({ down: isSimulatingDown() });
}

export async function POST(req: Request) {
  const { down } = await req.json();
  setSimulateDown(!!down);
  await logEvent({ actor: "sethu", type: "outage", ok: !down, summary: down ? "Sethu outage simulated" : "Sethu back online" });
  return Response.json({ down: isSimulatingDown() });
}
