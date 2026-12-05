// Storage: Upstash Redis (REST) when its env vars are set (Vercel), otherwise files under
// data/ for local development. Values are strings; callers store JSON or base64.
import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const remote = !!(URL_ && TOKEN);
const PREFIX = "praman:";
const DIR = path.join(process.cwd(), "data");

async function cmd<T>(...args: (string | number)[]): Promise<T> {
  const res = await fetch(URL_!, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(args), cache: "no-store" });
  const body = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis ${args[0]} failed: ${body.error ?? res.status}`);
  return body.result as T;
}

const fileOf = (key: string) => path.join(DIR, key.replace(/[^A-Za-z0-9/._-]/g, "_"));

export async function kvGet(key: string): Promise<string | null> {
  if (remote) return cmd<string | null>("GET", PREFIX + key);
  try {
    return await fs.readFile(fileOf(key), "utf8");
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: string) {
  if (remote) return void (await cmd("SET", PREFIX + key, value));
  await fs.mkdir(path.dirname(fileOf(key)), { recursive: true });
  await fs.writeFile(fileOf(key), value);
}

export async function kvIncr(key: string): Promise<number> {
  if (remote) return cmd<number>("INCR", PREFIX + key);
  const n = Number((await kvGet(key)) ?? 0) + 1;
  await kvSet(key, String(n));
  return n;
}

// Deletes every key under a prefix (e.g. "vault/").
export async function kvDelPrefix(prefix: string) {
  if (!remote) return fs.rm(fileOf(prefix), { recursive: true, force: true });
  let cursor = "0";
  do {
    const [next, keys] = await cmd<[string, string[]]>("SCAN", cursor, "MATCH", `${PREFIX}${prefix}*`, "COUNT", 200);
    if (keys.length) await cmd("DEL", ...keys);
    cursor = next;
  } while (cursor !== "0");
}
