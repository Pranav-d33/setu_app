// Per-user demo accounts: each user has their own password, stored as a scrypt hash in
// data/users.json. Seed passwords are generated on first run and written once to
// demo-logins.local.md (gitignored) for the presenter. Not production authentication.
import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { byKey, identities, loadIdentities, type Identity, type Kind } from "./identities";
import { kvGet, kvSet, remote } from "./kv";

const SECRET = process.env.SESSION_SECRET || "praman-dev-secret";
const COOKIE = "praman_session";
const LOGINS = path.join(process.cwd(), "demo-logins.local.md");

type UserRec = { key: string; username: string; salt: string; hash: string };

const hashPw = (pw: string, salt: string) => scryptSync(pw, salt, 32).toString("hex");
export const newPassword = () => randomBytes(6).toString("base64url");

async function readUsers(): Promise<UserRec[]> {
  const raw = await kvGet("users.json");
  return raw ? JSON.parse(raw) : [];
}
const writeUsers = (u: UserRec[]) => kvSet("users.json", JSON.stringify(u, null, 2));

// The plaintext list for the presenter is a local file only; hosted deployments never write it.
function appendLogins(text: string) {
  if (remote) return;
  writeFileSync(LOGINS, (existsSync(LOGINS) ? readFileSync(LOGINS, "utf8").trimEnd() + "\n" : "") + text);
}

// Creates an account (with a fresh password) for every identity that lacks one.
// On a hosted deployment, accounts are pushed from the local store (npm run push-accounts),
// so nothing is generated there with a password nobody has seen.
export async function ensureUsers() {
  if (remote) return [];
  await loadIdentities();
  const users = await readUsers();
  const created: { username: string; label: string; kind: Kind; password: string }[] = [];
  for (const id of identities()) {
    if (users.some((u) => u.key === id.key)) continue;
    const password = newPassword();
    const salt = randomBytes(16).toString("hex");
    users.push({ key: id.key, username: id.username, salt, hash: hashPw(password, salt) });
    created.push({ username: id.username, label: id.label, kind: id.kind, password });
  }
  if (created.length) {
    await writeUsers(users);
    const head = existsSync(LOGINS) ? "" : "# Praman demo logins\n\nGenerated on first run. Keep this file local (gitignored). Delete `data/users.json` and this file to regenerate.\n\n| Role | User name | Name | Password |\n|---|---|---|---|\n";
    appendLogins(head + created.map((c) => `| ${c.kind} | ${c.username} | ${c.label} | \`${c.password}\` |`).join("\n") + "\n");
  }
  return created;
}

export async function addUser(id: Identity) {
  const users = await readUsers();
  const password = newPassword();
  const salt = randomBytes(16).toString("hex");
  users.push({ key: id.key, username: id.username, salt, hash: hashPw(password, salt) });
  await writeUsers(users);
  appendLogins(`| ${id.kind} | ${id.username} | ${id.label} | \`${password}\` |\n`);
  return password;
}

export async function login(kind: string, username: string, password: string): Promise<Identity | null> {
  await ensureUsers();
  await loadIdentities();
  const u = (await readUsers()).find((x) => x.username === username.trim().toLowerCase());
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

export async function sessionOf(req: Request): Promise<Session | null> {
  await loadIdentities();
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
export async function requireRole(req: Request, ...kinds: Kind[]) {
  const s = await sessionOf(req);
  if (!s) throw new AuthError("Please log in");
  if (kinds.length && !kinds.includes(s.kind)) {
    const e = new AuthError(`Only ${kinds.join(" or ")} accounts can do this`);
    e.status = 403;
    throw e;
  }
  return s;
}
