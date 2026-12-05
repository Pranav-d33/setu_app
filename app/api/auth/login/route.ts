import { login, sessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const { kind, username, password } = await req.json();
  const id = await login(String(kind ?? ""), String(username ?? ""), String(password ?? ""));
  if (!id) return Response.json({ error: "Wrong role, username or password" }, { status: 401 });
  return Response.json({ user: { key: id.key, label: id.label, kind: id.kind } }, { headers: { "Set-Cookie": sessionCookie(id) } });
}
