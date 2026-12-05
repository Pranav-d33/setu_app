import { requireRole, sessionOf } from "@/lib/auth";
import { createCase, listCases } from "@/lib/praman";
import { byKey } from "@/lib/identities";
import { errorResponse } from "@/lib/http";

// Anyone may list cases; party names only for signed-in users.
export async function GET(req: Request) {
  const signedIn = !!(await sessionOf(req));
  const cases = await listCases();
  return Response.json({ cases: cases.map((c) => (signedIn ? c : { ...c, plaintiff: undefined, defendant: undefined, plaintiff_label: undefined, defendant_label: undefined })) });
}

// Only a law enforcement agency opens a case.
export async function POST(req: Request) {
  try {
    const s = await requireRole(req, "agency");
    const b = await req.json();
    const case_id = String(b.case_id ?? "").trim();
    if (!/^[A-Za-z0-9-]{3,40}$/.test(case_id)) return Response.json({ error: "Case ID: 3–40 letters, digits or dashes" }, { status: 400 });
    for (const k of [b.plaintiff, b.defendant]) if (byKey(k)?.kind !== "people") return Response.json({ error: "Plaintiff and defendant must be people" }, { status: 400 });
    const c = await createCase(s.id.key, { case_id, title: String(b.title ?? "").slice(0, 120) || case_id, plaintiff: b.plaintiff, defendant: b.defendant, asset_name: b.asset_name ? String(b.asset_name).slice(0, 40) : undefined });
    return Response.json({ case: { case_id: c.case_id } });
  } catch (e) {
    return errorResponse(e);
  }
}
