import { readFileSync } from "node:fs";
import path from "node:path";
import { ensureUsers } from "@/lib/auth";

// Demo only: lists this portal's seeded accounts on its login page when SHOW_DEMO_LOGINS=1.
// A real deployment leaves the flag off and this returns nothing.
export async function GET(req: Request) {
  if (process.env.SHOW_DEMO_LOGINS !== "1") return Response.json({ accounts: [] });
  await ensureUsers();
  const kind = new URL(req.url).searchParams.get("kind");
  let md = "";
  try {
    md = readFileSync(path.join(process.cwd(), "demo-logins.local.md"), "utf8");
  } catch {}
  const accounts = md
    .split("\n")
    .map((l) => l.split("|").map((x) => x.trim()))
    .filter((c) => c.length >= 6 && ["people", "agency", "court"].includes(c[1]))
    .map((c) => ({ kind: c[1], username: c[2], label: c[3], password: c[4].replace(/`/g, "") }))
    .filter((a) => a.kind === kind);
  return Response.json({ accounts });
}
