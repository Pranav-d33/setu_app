// One-time Sethu setup for Praman: 9 DIDs, 3 schemas, 8 issuer requests.
// Re-run to fill in anything missing and print approval status.
//   npm run setup            # create what's missing, print status
//   npm run setup -- status  # status only
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { caseSchema, evidenceSchema, rulingSchema } from "../lib/schemas.mjs";

const API = process.env.SETHU_API ?? "https://api.13-126-76-180.sslip.io";
const KEY = process.env.SETHU_API_KEY;
const TEAM = process.env.SETHU_TEAM || "praman";
const statusOnly = process.argv[2] === "status";
if (!KEY) {
  console.error("SETHU_API_KEY missing. Put it in .env.local (never commit it).");
  process.exit(1);
}

// Keep in sync with lib/identities.ts.
const PEOPLE = [
  ["localPolice", "Local Police", "Organization", "issuer"],
  ["cbi", "CBI", "Organization", "issuer"],
  ["localCourt", "Local Court", "Organization", "issuer"],
  ["highCourt", "High Court", "Organization", "issuer"],
  ["moriarty", "Prof Moriarty", "Human", "holder"],
  ["davy", "Davy Jones", "Human", "holder"],
  ["sherlock", "Sherlock Holmes", "Human", "holder"],
  ["sparrow", "Capt Jack Sparrow", "Human", "holder"],
  ["will", "Will Turner", "Human", "holder"],
];
const SCHEMAS = [
  { id: process.env.EVIDENCE_SCHEMA_ID || `${TEAM}-evidence-v2`, def: evidenceSchema, issuers: ["localPolice", "cbi"] },
  { id: process.env.CASE_SCHEMA_ID || `${TEAM}-case-v1`, def: caseSchema, issuers: ["localPolice", "cbi", "localCourt", "highCourt"] },
  { id: process.env.RULING_SCHEMA_ID || `${TEAM}-ruling-v1`, def: rulingSchema, issuers: ["localCourt", "highCourt"] },
];

async function call(method, path, body) {
  await new Promise((r) => setTimeout(r, 1100)); // stay under the 60/min limit
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}
const msg = (d) => d?.status ?? d?.error?.message ?? JSON.stringify(d);

const FILE = "identities.json";
const dids = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};

// 1. DIDs
for (const [key, label, subject_type, role] of PEOPLE) {
  if (dids[key] || statusOnly) continue;
  const r = await call("POST", "/v1/dids", { subject_type, role, label });
  if (!r.data.did) {
    console.error(`DID ${label}: ${r.status} ${msg(r.data)}`);
    process.exit(1);
  }
  dids[key] = r.data.did;
  writeFileSync(FILE, JSON.stringify(dids, null, 2) + "\n");
  console.log(`DID ${label.padEnd(18)} ${r.data.did}`);
}
if (!dids.localPolice) {
  console.error("No DIDs yet. Run without `status` first.");
  process.exit(1);
}

// 2. Schemas, 3. issuer approvals
for (const s of SCHEMAS) {
  let r = await call("GET", `/v1/schemas/${s.id}`);
  if (r.status === 404 && !statusOnly) {
    r = await call("POST", "/v1/schemas", {
      schema_id: s.id,
      name: s.def.name,
      version: s.def.version,
      credential_type: s.def.credential_type,
      author_did: dids.localPolice,
      json_schema: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: s.def.properties,
        required: s.def.required,
      },
      disclosable: s.def.disclosable,
    });
  }
  const schemaStatus = msg(r.data);
  console.log(`\nschema ${s.id}: ${schemaStatus}`);
  for (const key of s.issuers) {
    let i = await call("GET", `/v1/issuers/${dids[key]}/schemas/${s.id}`);
    if (i.status === 404 && !statusOnly && schemaStatus === "active") {
      i = await call("POST", "/v1/issuers", { issuer_did: dids[key], schema_id: s.id });
    }
    const label = PEOPLE.find((p) => p[0] === key)[1];
    console.log(`  issuer ${label.padEnd(13)} ${i.status === 404 ? (schemaStatus === "active" ? "not requested" : "waits for schema approval") : msg(i.data)}`);
  }
}

console.log(`\nSend organisers:
  schemas: ${SCHEMAS.map((s) => s.id).join(", ")}
  issuers: ${SCHEMAS.map((s) => `${s.id} ← ${s.issuers.map((k) => dids[k]).join(", ")}`).join("\n           ")}
Re-run \`npm run setup\` once the schemas are active to send the issuer requests.`);
