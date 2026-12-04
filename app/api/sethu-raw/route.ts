import { sethuRaw } from "@/lib/sethu";
import { errorResponse } from "@/lib/http";

// Raw passthrough of Sethu documents, byte for byte, so the browser can verify them itself
// (Sethu sends no CORS headers). Only these read-only paths are allowed.
const PUBLIC = [/^\/v1\/resolve\/did:sethu:[0-9a-f]{32}$/, /^\/status\/sl-[0-9a-f]{32}(-[1-8])?$/, /^\/schemas\/[A-Za-z0-9._-]+$/];
const KEYED = [/^\/v1\/schemas\/[A-Za-z0-9._-]+$/, /^\/v1\/assets\/[A-Za-z0-9._-]+\/(history|proof-bundle)$/, /^\/v1\/assets\/[A-Za-z0-9._-]+$/, /^\/v1\/issuers\/did:sethu:[0-9a-f]{32}\/schemas\/[A-Za-z0-9._-]+$/];

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get("path") ?? "";
  const pub = PUBLIC.some((r) => r.test(p));
  if (!pub && !KEYED.some((r) => r.test(p))) return Response.json({ error: "Path not allowed" }, { status: 400 });
  try {
    const r = await sethuRaw(p, !pub);
    return new Response(r.body, { status: r.status, headers: { "Content-Type": r.type, "X-Sethu-Url": r.url, "X-Sethu-Auth": pub ? "public" : "team-api-key", "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
