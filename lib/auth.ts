// Per-user demo accounts: each user has their own password, stored as a scrypt hash in
// data/users.json. Seed passwords are generated on first run and written once to
// demo-logins.local.md (gitignored) for the presenter. Not production authentication.
import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { byKey, identities, type Identity, type Kind } from "./identities";

const SECRET = process.env.SESSION_SECRET || "praman-dev-secret";
const COOKIE = "praman_session";
const USERS = path.join(process.cwd(), "data", "users.json");
const LOGINS = path.join(process.cwd(), "demo-logins.local.md");

type UserRec = { key: string; username: string; salt: string; hash: string };

const hashPw = (pw: string, salt: string) => scryptSync(pw, salt, 32).toString("hex");
export const newPassword = () => randomBytes(6).toString("base64url");

function readUsers(): UserRec[] {
  try {
    return JSON.parse(readFileSync(USERS, "utf8"));
  } catch {
    return [];
  }
}
function writeUsers(u: UserRec[]) {
  mkdirSync(path.dirname(USERS), { recursive: true });
  writeFileSync(USERS, JSON.stringify(u, null, 2));
}

// Creates an account (with a fresh password) for every identity that lacks one.
export function ensureUsers() {
  const users = readUsers();
  const created: { username: string; label: string; kind: Kind; password: string }[] = [];
  for (const id of identities()) {
    if (users.some((u) => u.key === id.key)) continue;
    const password = newPassword();
    const salt = randomBytes(16).toString("hex");
    users.push({ key: id.key, username: id.username, salt, hash: hashPw(password, salt) });
    created.push({ username: id.username, label: id.label, kind: id.kind, password });
  }
  if (created.length) {
    writeUsers(users);
    const head = existsSync(LOGINS) ? "" : "# Praman demo logins\n\nGenerated on first run. Keep this file local (gitignored). Delete `data/users.json` and this file to regenerate.\n\n| Role | User name | Name | Password |\n|---|---|---|---|\n";
    const rows = created.map((c) => `| ${c.kind} | ${c.username} | ${c.label} | \`${c.password}\` |`).join("\n");
    writeFileSync(LOGINS, (existsSync(LOGINS) ? readFileSync(LOGINS, "utf8").trimEnd() + "\n" : head) + rows + "\n");
  }
  return created;
}

export function addUser(id: Identity) {
  const users = readUsers();
  const password = newPassword();
  const salt = randomBytes(16).toString("hex");
  users.push({ key: id.key, username: id.username, salt, hash: hashPw(password, salt) });
  writeUsers(users);
  writeFileSync(LOGINS, (existsSync(LOGINS) ? readFileSync(LOGINS, "utf8").trimEnd() + "\n" : "") + `| ${id.kind} | ${id.username} | ${id.label} | \`${password}\` |\n`);
  return password;
}

export function login(kind: string, username: string, password: string): Identity | null {
  ensureUsers();
  const u = readUsers().find((x) => x.username === username.trim().toLowerCase());
  if (!u) return null;
  const want = Buffer.from(u.hash, "hex");
  const got = Buffer.from(hashPw(password, u.salt), "hex");
  if (!timingSafeEqual(want, got)) return null;
  const id = byKey(u.key);
  return id && id.kind === kind ? id : null;
}

const sign = (v: string) => createHmac("sha256", SECRET).update(v).digest("base64url");

export function sessionCookie(id: Identity) {
  const v = Buffer.from(JSON.stringify({ key: id.key, kind: id.kind })).toString("base64url");
  return `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export type Session = { key: string; kind: Kind; id: Identity };

export function sessionOf(req: Request): Session | null {
  const raw = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [v, sig] = raw.split(".");
  if (!v || !sig || sign(v) !== sig) return null;
  try {
    const s = JSON.parse(Buffer.from(v, "base64url").toString()) as { key: string; kind: Kind };
    const id = byKey(s.key);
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
