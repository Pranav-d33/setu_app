// Demo login: one seeded user per identity, one shared password from DEMO_PASSWORD.
// This is NOT real authentication; the UI says so.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { identities, type Identity, type Kind } from "./identities";

const SECRET = process.env.SESSION_SECRET || "praman-dev-secret";
const COOKIE = "praman_session";

export type Session = { key: string; kind: Kind };

const sign = (v: string) => createHmac("sha256", SECRET).update(v).digest("base64url");

export function login(kind: string, username: string, password: string): Identity | null {
  const expected = Buffer.from(process.env.DEMO_PASSWORD || "praman-demo");
  const got = Buffer.from(password);
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  return identities().find((i) => i.username === username.trim().toLowerCase() && i.kind === kind) ?? null;
}

export function sessionCookie(id: Identity) {
  const v = Buffer.from(JSON.stringify({ key: id.key, kind: id.kind })).toString("base64url");
  return `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function sessionOf(req: Request): (Session & { id: Identity }) | null {
  const raw = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [v, sig] = raw.split(".");
  if (!v || !sig || sign(v) !== sig) return null;
  try {
    const s = JSON.parse(Buffer.from(v, "base64url").toString()) as Session;
    const id = identities().find((i) => i.key === s.key);
    return id ? { ...s, id } : null;
  } catch {
    return null;
  }
}

export class AuthError extends Error {
  status = 401;
}
export function requireRole(req: Request, ...kinds: Kind[]) {
  const s = sessionOf(req);
  if (!s) throw new AuthError("Please log in");
  if (kinds.length && !kinds.includes(s.kind)) {
    const e = new AuthError(`Only ${kinds.join(" or ")} accounts can do this`);
    e.status = 403;
    throw e;
  }
  return s;
}
