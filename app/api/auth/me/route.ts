import { sessionOf } from "@/lib/auth";

export async function GET(req: Request) {
  const s = await sessionOf(req);
  return Response.json({ user: s ? { key: s.id.key, label: s.id.label, kind: s.kind, did: s.id.did } : null });
}
