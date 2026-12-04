import { resetDemo } from "@/lib/praman";
import { setSimulateDown } from "@/lib/sethu";

// Clears local demo state. Credentials already issued on Sethu stay there.
export async function POST() {
  setSimulateDown(false);
  await resetDemo();
  return Response.json({ ok: true });
}
