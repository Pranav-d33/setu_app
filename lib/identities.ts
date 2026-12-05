// Praman identities. The four institutions and five seeded people come from identities.json
// (written by `npm run setup`); agencies can register more people at runtime (stored via lib/kv).
// Without a DID file, deterministic mock DIDs are used so the app runs in mock mode.
import "server-only";
import { createHash } from "node:crypto";
import { kvGet, kvSet } from "./kv";
// Bundled at build time so hosted deployments always have it.
import DIDS from "../identities.json";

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

const mockDid = (key: string) => "did:sethu:" + createHash("sha256").update("praman-mock-" + key).digest("hex").slice(0, 32);

// People registered at runtime live in storage (Redis on Vercel). They are cached here and
// refreshed by loadIdentities(), which every session check awaits first.
let registered: Identity[] = [];
export async function loadIdentities() {
  const raw = await kvGet("people.json");
  registered = raw ? JSON.parse(raw) : [];
  return identities();
}
export async function saveRegistered(people: Identity[]) {
  await kvSet("people.json", JSON.stringify(people, null, 2));
  registered = people;
}
export const registeredPeople = () => registered;

export function identities(): Identity[] {
  const dids = DIDS as Record<string, string>;
  return [...BASE.map((p) => ({ ...p, did: dids[p.key] ?? mockDid(p.key) })), ...registered.map((p) => ({ ...p, dynamic: true }))];
}

export const byKey = (key?: string) => identities().find((i) => i.key === key);
export const byDid = (did?: string) => identities().find((i) => i.did === did);
export const byUsername = (u: string) => identities().find((i) => i.username === u.trim().toLowerCase());
export const labelOf = (did?: string) => byDid(did)?.label ?? (did ? did.slice(0, 22) + "…" : "—");
export const newMockDid = mockDid;
