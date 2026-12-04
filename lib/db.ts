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

export type EvidenceRecord = {
  id: string;
  case_id: string;
  description: string;
  issuer: string; // agency key that signed it
  holder: string; // identity key holding the credential
  filedby?: string; // identity key, absent when anonymous
  anonymous: boolean; // filedby withheld from the court
  file: { name: string; cid: string; uri: string; sha256: string; size: number; mock: boolean };
  credential_id: string;
  credential: string;
  presented: { to: string; nonce: string; audience: string; disclosed: string[]; presentation: string };
  verify?: VerifyResult;
  rehash?: { match: boolean; at: string; got: string };
  status: "admissible" | "inadmissible";
  ruled_by?: string;
  filed_at: string;
};

export const getCases = () => readJson<CaseRecord[]>("cases", []);
export const saveCases = (c: CaseRecord[]) => writeJson("cases", c);
export const getEvidence = () => readJson<EvidenceRecord[]>("evidence", []);
export const saveEvidence = (e: EvidenceRecord[]) => writeJson("evidence", e);

// ---------- network activity feed ----------
export type NetEvent = { id: string; at: string; actor: string; type: string; summary: string; checks?: Check[]; ok?: boolean };

export async function logEvent(e: Omit<NetEvent, "id" | "at">) {
  const all = await readJson<NetEvent[]>("events", []);
  all.push({ ...e, id: Math.random().toString(36).slice(2, 10), at: new Date().toISOString() });
  await writeJson("events", all.slice(-300));
}
export const getEvents = () => readJson<NetEvent[]>("events", []);
