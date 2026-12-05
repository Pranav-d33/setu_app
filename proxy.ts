// Server-side access control for pages. Each portal only renders for its own role; anyone
// else is sent to that portal's login. APIs enforce roles again on every call (lib/auth.ts).
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const SECRET = process.env.SESSION_SECRET || "praman-dev-secret";
type Kind = "people" | "agency" | "court";

function session(req: NextRequest): { key: string; kind: Kind } | null {
  const raw = req.cookies.get("praman_session")?.value;
  if (!raw) return null;
  const [v, sig] = raw.split(".");
  if (!v || !sig) return null;
  const want = Buffer.from(createHmac("sha256", SECRET).update(v).digest("base64url"));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    return JSON.parse(Buffer.from(v, "base64url").toString());
  } catch {
    return null;
  }
}

const PORTAL: Record<string, Kind> = { citizen: "people", agency: "agency", court: "court" };
const HOME: Record<Kind, string> = { people: "/citizen", agency: "/agency", court: "/court" };

// Optional whole-site gate for hosted demos (HTTP Basic). Set SITE_PASSWORD to enable.
const SITE_PASSWORD = process.env.SITE_PASSWORD;
function siteGate(req: NextRequest) {
  if (!SITE_PASSWORD) return null;
  const h = req.headers.get("authorization") ?? "";
  const pw = h.startsWith("Basic ") ? Buffer.from(h.slice(6), "base64").toString().split(":").slice(1).join(":") : "";
  const a = Buffer.from(pw);
  const b = Buffer.from(SITE_PASSWORD);
  if (a.length === b.length && timingSafeEqual(a, b)) return null;
  return new NextResponse("Praman demo: authentication required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Praman demo"' } });
}

export function proxy(req: NextRequest) {
  const gate = siteGate(req);
  if (gate) return gate;
  const { pathname } = req.nextUrl;
  const s = session(req);
  const [, first, second] = pathname.split("/");

  // Portal pages: /citizen, /agency, /court (and everything under them) except their login.
  if (PORTAL[first]) {
    if (second === "login") return s?.kind === PORTAL[first] ? NextResponse.redirect(new URL(HOME[s.kind], req.url)) : NextResponse.next();
    if (!s) return NextResponse.redirect(new URL(`/${first}/login?next=${encodeURIComponent(pathname)}`, req.url));
    if (s.kind !== PORTAL[first]) return NextResponse.redirect(new URL(`${HOME[s.kind]}?denied=${first}`, req.url));
    return NextResponse.next();
  }

  // Shared records need a signed-in user of any portal; the API decides what each one sees.
  if ((first === "cases" && second) || first === "vault") {
    if (!s) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname)}`, req.url));
  }
  return NextResponse.next();
}

// Everything except static assets, so the optional site gate covers pages and APIs.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
