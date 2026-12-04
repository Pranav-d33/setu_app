// The nine Praman identities. DIDs come from identities.json (written by `npm run setup`);
// without it, deterministic mock DIDs are used so the app runs in mock mode.
import "server-only";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

export type Kind = "agency" | "court" | "people";

export const PEOPLE = [
  { key: "localPolice", label: "Local Police", kind: "agency", username: "police", subject_type: "Organization", role: "issuer" },
  { key: "cbi", label: "CBI", kind: "agency", username: "cbi", subject_type: "Organization", role: "issuer" },
  { key: "localCourt", label: "Local Court", kind: "court", username: "localcourt", subject_type: "Organization", role: "issuer" },
  { key: "highCourt", label: "High Court", kind: "court", username: "highcourt", subject_type: "Organization", role: "issuer" },
  { key: "moriarty", label: "Prof Moriarty", kind: "people", username: "moriarty", subject_type: "Human", role: "holder" },
  { key: "davy", label: "Davy Jones", kind: "people", username: "davy", subject_type: "Human", role: "holder" },
  { key: "sherlock", label: "Sherlock Holmes", kind: "people", username: "sherlock", subject_type: "Human", role: "holder" },
  { key: "sparrow", label: "Capt Jack Sparrow", kind: "people", username: "sparrow", subject_type: "Human", role: "holder" },
  { key: "will", label: "Will Turner", kind: "people", username: "will", subject_type: "Human", role: "holder" },
] as const;

export type IdKey = (typeof PEOPLE)[number]["key"];
export type Identity = (typeof PEOPLE)[number] & { did: string };

const TEAM = process.env.SETHU_TEAM || "praman";
export const SCHEMAS = {
  evidence: process.env.EVIDENCE_SCHEMA_ID || `${TEAM}-evidence-v1`,
  case: process.env.CASE_SCHEMA_ID || `${TEAM}-case-v1`,
};

// Which identity may issue which schema: the multi-issuer map that setup requests.
export const ISSUERS: Record<keyof typeof SCHEMAS, IdKey[]> = {
  evidence: ["localPolice", "cbi"],
  case: ["localPolice", "cbi", "localCourt", "highCourt"],
};

function loadDids(): Partial<Record<IdKey, string>> {
  try {
    return JSON.parse(readFileSync(path.join(process.cwd(), "identities.json"), "utf8"));
  } catch {
    return {};
  }
}

const mockDid = (key: string) => "did:sethu:" + createHash("sha256").update("praman-mock-" + key).digest("hex").slice(0, 32);

export function identities(): Identity[] {
  const dids = loadDids();
  return PEOPLE.map((p) => ({ ...p, did: dids[p.key] ?? mockDid(p.key) }));
}

export const byKey = (key: string) => identities().find((i) => i.key === key);
export const byDid = (did?: string) => identities().find((i) => i.did === did);
export const labelOf = (did?: string) => byDid(did)?.label ?? (did ? did.slice(0, 22) + "…" : "—");
