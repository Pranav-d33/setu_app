import { requireRole } from "@/lib/auth";
import { registerPerson } from "@/lib/praman";
import { identities } from "@/lib/identities";
import { errorResponse } from "@/lib/http";

// Anyone signed in can list people (names only) to pick parties; agencies register new ones.
export async function GET(req: Request) {
  try {
    await requireRole(req);
    return Response.json({ people: identities().filter((i) => i.kind === "people").map((i) => ({ key: i.key, label: i.label, username: i.username })) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const s = await requireRole(req, "agency");
    const { label } = await req.json();
    const p = await registerPerson(s.id.key, String(label ?? ""));
    // The password is shown once to the registering officer, to hand to the person.
    return Response.json({ person: { label: p.label, username: p.username, did: p.did, password: p.password } });
  } catch (e) {
    return errorResponse(e);
  }
}
