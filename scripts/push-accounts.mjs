// Copies local accounts (scrypt hashes) and registered people to the hosted Redis store, so
// the passwords in demo-logins.local.md work on the deployment. Plaintext passwords never leave
// this machine. Needs KV_REST_API_URL / KV_REST_API_TOKEN (e.g. from `vercel env pull`).
//   node --env-file=.env.vercel scripts/push-accounts.mjs
import { readFileSync } from "node:fs";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
if (!URL_ || !TOKEN) {
  console.error("Redis env vars missing. Run `vercel env pull .env.vercel` first.");
  process.exit(1);
}

async function set(key, value) {
  const res = await fetch(URL_, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(["SET", `praman:${key}`, value]) });
  const body = await res.json();
  if (body.error) throw new Error(body.error);
}

for (const name of ["users.json", "people.json"]) {
  let raw;
  try {
    raw = readFileSync(`data/${name}`, "utf8");
  } catch {
    console.log(`skip ${name} (not found locally)`);
    continue;
  }
  await set(name, raw);
  console.log(`pushed ${name}: ${JSON.parse(raw).length} record(s)`);
}
