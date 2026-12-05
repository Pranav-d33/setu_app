import { createHmac, timingSafeEqual } from "node:crypto";

// Checks the hosted-demo site password and sets the gate cookie the proxy looks for.
export async function POST(req: Request) {
  const site = process.env.SITE_PASSWORD;
  if (!site) return Response.json({ ok: true });
  const { password } = await req.json().catch(() => ({ password: "" }));
  const a = Buffer.from(String(password ?? ""));
  const b = Buffer.from(site);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "Wrong site password" }, { status: 401 });
  const token = createHmac("sha256", process.env.SESSION_SECRET || "praman-dev-secret").update("gate:" + site).digest("base64url");
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return Response.json({ ok: true }, { headers: { "Set-Cookie": `praman_gate=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secure}` } });
}
