// Praman identities. The four institutions and five seeded people come from identities.json
// (written by `npm run setup`); agencies can register more people at runtime (data/people.json).
// Without a DID file, deterministic mock DIDs are used so the app runs in mock mode.
import "server-only";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

export type Kind = "agency" | "court" | "people";
export type Identity = { key: string; label: string; kind: Kind; username: string; did: string; dynamic?: boolean };

const BASE: Omit<Identity, "did">[] = [
  { key: "localPolice", label: "Local Police", kind: "agency", username: "police" },
  { key: "cbi", label: "CBI", kind: "agency", username: "cbi" },
  { key: "localCourt", label: "Local Court", kind: "court", username: "localcourt" },
  { key: "highCourt", label: "High Court", kind: "court", username: "highcourt" },
  { key: "moriarty", label: "Prof Moriarty", kind: "people", username: "moriarty" },
  { key: "davy", label: "Davy Jones", kind: "people", username: "davy" },
  { key: "sherlock", label: "Sherlock Holmes", kind: "people", username: "sherlock" },
  { key: "sparrow", label: "Capt Jack Sparrow", kind: "people", username: "sparrow" },
  { key: "will", label: "Will Turner", kind: "people", username: "will" },
];

const TEAM = process.env.SETHU_TEAM || "praman";
export const SCHEMAS = {
  evidence: process.env.EVIDENCE_SCHEMA_ID || `${TEAM}-evidence-v2`,
  case: process.env.CASE_SCHEMA_ID || `${TEAM}-case-v1`,
  ruling: process.env.RULING_SCHEMA_ID || `${TEAM}-ruling-v1`,
};

// Which institution may issue which schema: the multi-issuer map that setup requests.
export const ISSUERS: Record<keyof typeof SCHEMAS, string[]> = {
  evidence: ["localPolice", "cbi"],
  case: ["localPolice", "cbi", "localCourt", "highCourt"],
  ruling: ["localCourt", "highCourt"],
};

const readJsonSync = <T,>(file: string, fallback: T): T => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};
const mockDid = (key: string) => "did:sethu:" + createHash("sha256").update("praman-mock-" + key).digest("hex").slice(0, 32);

export const PEOPLE_FILE = path.join(process.cwd(), "data", "people.json");

export function identities(): Identity[] {
  const dids = readJsonSync<Record<string, string>>(path.join(process.cwd(), "identities.json"), {});
  const extra = readJsonSync<Identity[]>(PEOPLE_FILE, []);
  return [...BASE.map((p) => ({ ...p, did: dids[p.key] ?? mockDid(p.key) })), ...extra.map((p) => ({ ...p, dynamic: true }))];
}

export const byKey = (key?: string) => identities().find((i) => i.key === key);
export const byDid = (did?: string) => identities().find((i) => i.did === did);
export const byUsername = (u: string) => identities().find((i) => i.username === u.trim().toLowerCase());
export const labelOf = (did?: string) => byDid(did)?.label ?? (did ? did.slice(0, 22) + "…" : "—");
export const newMockDid = mockDid;
