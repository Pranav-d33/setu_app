// JSON-file collections shared by every screen. Demo scale; synthetic data only.
import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "data");

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, `${name}.json`), "utf8"));
  } catch {
    return fallback;
  }
}

export async function writeJson(name: string, value: unknown) {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${name}.json`), JSON.stringify(value, null, 2));
}

export type Check = { name: string; passed: boolean; detail?: string };
export type VerifyResult = { valid: boolean; checks: Check[]; claims?: Record<string, unknown>; issuer?: string; at: string };

// One Case credential per party per version; the newest version is the live one.
export type CaseVersion = {
  version: number;
  claims: Record<string, unknown>;
  issuer: string; // identity key
  issued_at: string;
  note: string;
  copies: { holder: string; credential_id: string; credential: string }[];
  revoked: boolean;
  verify?: VerifyResult;
};

export type CaseRecord = {
  case_id: string;
  title: string;
  agency: string; // identity key that opened the case
  plaintiff: string;
  defendant: string;
  asset?: { asset_id: string; name: string };
  versions: CaseVersion[];
  public_view?: { version: number; result: VerifyResult; disclosed: string[] };
};

export type EvidenceStatus = "filed" | "admitted" | "rejected" | "redaction_ordered" | "correction_ordered" | "superseded";

// A presentation made to one audience under the disclosure policy.
export type Presented = { audience: string; to: string; nonce: string; aud: string; disclosed: string[]; presentation: string; at: string; verify?: VerifyResult };

export type EvidenceRecord = {
  id: string;
  evidence_id: string; // vault ID
  case_id: string;
  type: string;
  title: string;
  version: number;
  supersedes?: string; // previous credential_id
  issuer: string; // agency key that signed it
  holder: string; // identity key holding the credential
  filedby?: string;
  anonymous: boolean;
  minor: boolean;
  claims: Record<string, unknown>; // everything signed (server-side only)
  credential_id: string;
  credential: string; // full SD-JWT incl. all disclosures (never sent to other audiences)
  custody_asset?: string;
  presentations: Presented[];
  status: EvidenceStatus;
  rulings: { ruling_id: string; decision: string; court: string; at: string }[];
  filed_at: string;
};

export type RulingRecord = {
  ruling_id: string;
  case_id: string;
  court: string; // key
  decisions: { evidence_id: string; decision: string }[];
  order_text: string;
  order_hash: string;
  credential_id: string;
  credential: string;
  issued_at: string;
};

export const getCases = () => readJson<CaseRecord[]>("cases", []);
export const saveCases = (c: CaseRecord[]) => writeJson("cases", c);
export const getEvidence = () => readJson<EvidenceRecord[]>("evidence", []);
export const getRulings = () => readJson<RulingRecord[]>("rulings", []);
export const saveRulings = (r: RulingRecord[]) => writeJson("rulings", r);
export const saveEvidence = (e: EvidenceRecord[]) => writeJson("evidence", e);

// ---------- network activity feed ----------
export type NetEvent = { id: string; at: string; actor: string; type: string; summary: string; checks?: Check[]; ok?: boolean };

export async function logEvent(e: Omit<NetEvent, "id" | "at">) {
  const all = await readJson<NetEvent[]>("events", []);
  all.push({ ...e, id: Math.random().toString(36).slice(2, 10), at: new Date().toISOString() });
  await writeJson("events", all.slice(-300));
}
export const getEvents = () => readJson<NetEvent[]>("events", []);
