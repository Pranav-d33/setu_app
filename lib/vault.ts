// Mock of the government evidence store, modelled on e-Sakshya (MHA's evidence-capture app
// under BNSS 2023): every item gets a vault ID, its content is hashed at capture, a type-specific
// metadata record is kept beside it, electronic records carry a BSA 2023 s.63 certificate, and
// every hand-over is appended to a hash-chained custody log. The credential on Sethu carries
// the hashes, so the vault can be audited against the chain.
// Content is kept in data/vault; set IPFS_API to also pin it to IPFS.
import "server-only";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { storeFile } from "./files";
import { EVIDENCE_TYPES } from "./schemas.mjs";
import { TYPE_FIELDS } from "./evidence-types";
export { TYPE_FIELDS };

const DIR = path.join(process.cwd(), "data", "vault");
const sha = (b: Buffer | string) => "0x" + createHash("sha256").update(b).digest("hex");
// Canonical JSON (sorted keys) so a metadata hash is reproducible by anyone.
export const canonical = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canonical).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}` : JSON.stringify(v);

export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export type CustodyEntry = { seq: number; at: string; action: string; by: string; note: string; prev: string; hash: string };
export type VaultRecord = {
  evidence_id: string;
  case_id: string;
  type: EvidenceType;
  title: string;
  file: { name: string; mime: string; size: number; sha256: string; cid: string; ipfs: boolean };
  captured_at: string;
  captured_by: string;
  metadata: Record<string, string>;
  metadata_hash: string;
  section63?: { part_a: string; part_b: string; hash_algorithm: string; hash: string; text_hash: string };
  custody: CustodyEntry[];
  storage: string;
};

async function nextId() {
  await fs.mkdir(DIR, { recursive: true });
  const n = (await fs.readdir(DIR)).filter((f) => f.endsWith(".json")).length + 1;
  return `ESK-${new Date().getFullYear()}-${String(n).padStart(6, "0")}`;
}

function chain(prev: CustodyEntry | undefined, e: Omit<CustodyEntry, "seq" | "prev" | "hash">): CustodyEntry {
  const seq = (prev?.seq ?? 0) + 1;
  const prevHash = prev?.hash ?? "0x" + "0".repeat(64);
  return { ...e, seq, prev: prevHash, hash: sha(canonical({ ...e, seq, prev: prevHash })) };
}

export async function deposit(input: {
  case_id: string;
  type: EvidenceType;
  title: string;
  file: { buf: Buffer; name: string; mime: string };
  captured_at: string;
  captured_by: string; // label
  metadata: Record<string, string>;
}): Promise<VaultRecord> {
  const evidence_id = await nextId();
  const stored = await storeFile(input.file.buf, input.file.name);
  const metadata = { ...input.metadata, evidence_id, type: input.type, case_id: input.case_id };
  const rec: VaultRecord = {
    evidence_id,
    case_id: input.case_id,
    type: input.type,
    title: input.title,
    file: { name: input.file.name, mime: input.file.mime || "application/octet-stream", size: stored.size, sha256: stored.sha256, cid: stored.cid, ipfs: !stored.mock },
    captured_at: input.captured_at,
    captured_by: input.captured_by,
    metadata,
    metadata_hash: sha(canonical(metadata)),
    custody: [],
    storage: stored.mock ? "e-Sakshya vault (mock, local)" : "e-Sakshya vault (mock) + IPFS",
  };
  // BSA 2023 s.63(4): electronic records come with a certificate stating the hash of the record.
  if (TYPE_FIELDS[input.type]?.electronic) {
    const text = `Certificate under s.63(4) BSA 2023. Record ${evidence_id}, ${input.file.name}, SHA-256 ${stored.sha256}. Part A: produced by ${input.captured_by}. Part B: hash verified by the e-Sakshya vault.`;
    rec.section63 = { part_a: input.captured_by, part_b: "e-Sakshya vault (expert)", hash_algorithm: "SHA-256", hash: stored.sha256, text_hash: sha(text) };
  }
  rec.custody.push(chain(undefined, { at: new Date().toISOString(), action: "captured", by: input.captured_by, note: `Deposited in vault; content hash ${stored.sha256.slice(0, 18)}…` }));
  await save(rec);
  return rec;
}

export async function getRecord(id: string): Promise<VaultRecord | null> {
  if (!/^ESK-\d{4}-\d{6}$/.test(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, `${id}.json`), "utf8"));
  } catch {
    return null;
  }
}

async function save(rec: VaultRecord) {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${rec.evidence_id}.json`), JSON.stringify(rec, null, 2));
}

export async function custody(id: string, action: string, by: string, note: string) {
  const rec = await getRecord(id);
  if (!rec) return;
  rec.custody.push(chain(rec.custody.at(-1), { at: new Date().toISOString(), action, by, note }));
  await save(rec);
}

// Recomputes the custody chain; any edited entry breaks every hash after it.
export function checkCustody(rec: VaultRecord) {
  let prev = "0x" + "0".repeat(64);
  return rec.custody.map((e) => {
    const { seq, prev: p, hash, ...rest } = e;
    const ok = p === prev && hash === sha(canonical({ ...rest, seq, prev: p }));
    prev = hash;
    return { seq, ok };
  });
}

export const metadataHashOf = (rec: VaultRecord) => sha(canonical(rec.metadata));
