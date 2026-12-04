// Praman flows. Four issuers act on one case: an agency files evidence and opens the case,
// the Local Court and the High Court re-issue it as it moves, and the judgment closes it.
import "server-only";
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { assetHistory, checksOf, createAsset, createDid, issue, present, setStatus, transferAsset, verify } from "./sethu";
import { byKey, byUsername, labelOf, newMockDid, SCHEMAS, type Identity } from "./identities";
import { addUser } from "./auth";
import { AUDIENCES, AUDIENCE_LABEL, decide, disclosedFor, type Audience, type PolicyInput } from "./policy";
import { canonical, checkCustody, custody as vaultCustody, deposit, getRecord, metadataHashOf, TYPE_FIELDS, type EvidenceType } from "./vault";
import { DECISIONS, EVIDENCE_TYPES } from "./schemas.mjs";
import { cidOf, readFile, sha256Hex, storeFile } from "./files";
import { getCases, getEvidence, getRulings, logEvent, readJson, saveCases, saveEvidence, saveRulings, writeJson, type CaseRecord, type CaseVersion, type EvidenceRecord, type Presented, type VerifyResult } from "./db";

export class FlowError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const rid = () => randomBytes(4).toString("hex");
const now = () => new Date().toISOString();
const did = (key: string) => {
  const i = byKey(key);
  if (!i) throw new FlowError(`Unknown identity ${key}`);
  return i.did;
};
const name = (key?: string) => (key ? byKey(key)?.label ?? key : "—");
const audienceOf = (courtKey: string) => `praman-${courtKey}`;
const courtKeyOf = (court: string) => (court === "High Court" ? "highCourt" : "localCourt");

async function verifyNow(credential: string, nonce?: string, audience?: string): Promise<VerifyResult> {
  const r = await verify(credential, nonce, audience);
  return { valid: r.valid, checks: checksOf(r), claims: (r.claims ?? undefined) as Record<string, unknown> | undefined, issuer: (r.issuer as string) ?? undefined, at: now() };
}

async function mustCase(caseId: string) {
  const all = await getCases();
  const c = all.find((x) => x.case_id === caseId);
  if (!c) throw new FlowError(`No case ${caseId}`, 404);
  return { all, c };
}
const latest = (c: CaseRecord) => c.versions[c.versions.length - 1];

// ---------- cases ----------

async function issueVersion(c: CaseRecord, issuerKey: string, claims: Record<string, unknown>, note: string): Promise<CaseVersion> {
  // Each party holds their own copy, so both are notified in their wallets.
  const copies: CaseVersion["copies"] = [];
  for (const holder of [c.plaintiff, c.defendant]) {
    const res = await issue({ issuer_did: did(issuerKey), schema_id: SCHEMAS.case, holder_did: did(holder), claims: claims as Record<string, string | number> });
    copies.push({ holder, credential_id: res.credential_id, credential: res.credential });
  }
  return { version: Number(claims.version), claims, issuer: issuerKey, issued_at: now(), note, copies, revoked: false };
}

export async function createCase(agencyKey: string, input: { case_id: string; title: string; plaintiff: string; defendant: string; asset_name?: string }) {
  const all = await getCases();
  if (all.some((c) => c.case_id === input.case_id)) throw new FlowError(`Case ${input.case_id} already exists`, 409);
  if (input.plaintiff === input.defendant) throw new FlowError("Plaintiff and defendant must differ");
  const c: CaseRecord = { case_id: input.case_id, title: input.title, agency: agencyKey, plaintiff: input.plaintiff, defendant: input.defendant, versions: [] };
  const claims = {
    case_id: c.case_id,
    status: "ongoing",
    is_with_higher_court: false,
    evidence: [] as string[],
    court: "Local Court",
    plaintiff: did(c.plaintiff),
    defendant: did(c.defendant),
    version: 1,
  };
  c.versions.push(await issueVersion(c, agencyKey, claims, `Case opened by ${name(agencyKey)} in the Local Court`));

  // The disputed item goes into the Local Court's custody on Sethu's chain.
  if (input.asset_name) {
    const asset_id = `praman-${input.asset_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
    await createAsset({
      asset_id,
      creator_did: did(agencyKey),
      owner_did: did("localCourt"),
      metadata_hash: sha256Hex(Buffer.from(JSON.stringify({ case_id: c.case_id, asset: input.asset_name }))),
      media_hash: sha256Hex(Buffer.from(input.asset_name)),
    });
    c.asset = { asset_id, name: input.asset_name };
  }
  all.push(c);
  await saveCases(all);
  await logEvent({
    actor: agencyKey,
    type: "issue",
    ok: true,
    summary: `${name(agencyKey)} opened case ${c.case_id}: ${name(c.plaintiff)} v ${name(c.defendant)}. Both parties notified.${c.asset ? ` ${c.asset.name} registered on chain in Local Court custody.` : ""}`,
  });
  return c;
}

// A status change = new Case credential from the court hearing it, then revoke the old one.
async function advance(courtKey: string, caseId: string, changes: Record<string, unknown>, note: string) {
  const { all, c } = await mustCase(caseId);
  const cur = latest(c);
  if (cur.claims.status === "judged") throw new FlowError("This case is already judged", 409);
  const hearing = courtKeyOf(String(cur.claims.court));
  if (hearing !== courtKey) throw new FlowError(`Only the ${cur.claims.court} can act on this case now`, 403);

  const evidence = (await getEvidence()).filter((e) => e.case_id === caseId && ["filed", "admitted", "redaction_ordered"].includes(e.status)).map((e) => e.credential_id);
  const claims = { ...cur.claims, ...changes, evidence, version: cur.version + 1 };
  const next = await issueVersion(c, courtKey, claims, note);
  for (const copy of cur.copies) await setStatus(copy.credential_id, "revoke");
  cur.revoked = true;
  c.versions.push(next);
  c.public_view = undefined;
  await saveCases(all);
  await logEvent({ actor: courtKey, type: "revoke", summary: `${name(courtKey)} superseded case ${caseId} v${cur.version}: old copies revoked` });
  await logEvent({ actor: courtKey, type: "issue", ok: true, summary: `${name(courtKey)} issued case ${caseId} v${next.version}: ${note}` });
  return { c, next };
}

export async function setCaseStatus(courtKey: string, caseId: string, status: string) {
  if (status === "to_high_court") {
    const { c } = await advance(courtKey, caseId, { status: "to_high_court", court: "High Court", is_with_higher_court: true }, "Referred to the High Court");
    if (c.asset) await moveAsset(c, "localCourt", "highCourt", courtKey, "custody passed to the High Court");
    // Every live evidence item's on-chain custody follows the case to the High Court.
    const all = await getEvidence();
    for (const e of all.filter((x) => x.case_id === caseId && x.custody_asset && x.status !== "superseded")) {
      await transferAsset(e.custody_asset!, did("highCourt"), did("localCourt"));
      await vaultCustody(e.evidence_id, "transferred", "High Court", "Case referred; custody moved on chain");
      e.presentations.push(await presentTo(e, "court", "highCourt"));
    }
    await saveEvidence(all);
    if (all.some((x) => x.case_id === caseId)) await logEvent({ actor: "sethu", type: "asset", ok: true, summary: `Custody of case ${caseId}'s evidence moved on chain to the High Court; evidence re-presented to it` });
    return c;
  }
  if (!["ongoing", "pending", "referred_mediation"].includes(status)) throw new FlowError("Use the judgment form to judge a case");
  const label = { ongoing: "Hearing resumed", pending: "Adjourned (pending)", referred_mediation: "Referred to mediation" }[status as "ongoing"];
  return (await advance(courtKey, caseId, { status }, label)).c;
}

export async function deliverJudgment(courtKey: string, caseId: string, winner: "plaintiff" | "defendant", file: { buf: Buffer; name: string }) {
  const { c: before } = await mustCase(caseId);
  const winnerKey = winner === "plaintiff" ? before.plaintiff : before.defendant;
  const stored = await storeFile(file.buf, file.name);
  const { c } = await advance(courtKey, caseId, { status: "judged", judgment: stored.uri, winner }, `Judgment in favour of the ${winner} (${name(winnerKey)})`);
  if (c.asset) await moveAsset(c, courtKey, winnerKey, courtKey, `released to ${name(winnerKey)} by judgment`);
  return c;
}

async function moveAsset(c: CaseRecord, fromKey: string, toKey: string, actor: string, note: string) {
  await transferAsset(c.asset!.asset_id, did(toKey), did(fromKey));
  await logEvent({ actor, type: "asset", ok: true, summary: `${c.asset!.name}: ${note} (on chain)` });
}

export async function verifyCase(caseId: string) {
  const { all, c } = await mustCase(caseId);
  for (const v of c.versions) {
    v.verify = await verifyNow(v.copies[0].credential);
    await logEvent({ actor: "sethu", type: "verify", ok: v.verify.valid, checks: v.verify.checks, summary: `Case ${caseId} v${v.version} (issued by ${name(v.issuer)}): ${v.verify.valid ? "valid" : "invalid"}` });
  }
  await saveCases(all);
  return c;
}

// Public view: a real selective-disclosure presentation. Only the judgment is revealed;
// the parties' DIDs stay hidden even though the issuer signed them.
export async function publicView(caseId: string) {
  const { all, c } = await mustCase(caseId);
  const cur = latest(c);
  if (c.public_view?.version === cur.version) return c.public_view;
  const copy = cur.copies.find((x) => x.holder === c.defendant) ?? cur.copies[0];
  const disclosed = cur.claims.judgment ? ["judgment"] : [];
  const nonce = randomBytes(9).toString("base64url");
  const { presentation } = await present({ credential_id: copy.credential_id, holder_did: did(copy.holder), disclose: disclosed, nonce, audience: "praman-public" }, copy.credential);
  const result = await verifyNow(presentation, nonce, "praman-public");
  c.public_view = { version: cur.version, result, disclosed };
  await saveCases(all);
  await logEvent({ actor: "sethu", type: "present", ok: result.valid, checks: result.checks, summary: `Public view of case ${caseId} v${cur.version}: disclosed ${disclosed.join(", ") || "no optional claims"}; plaintiff and defendant hidden` });
  return c.public_view;
}

// ---------- evidence ----------

const policyInput = (e: EvidenceRecord): PolicyInput => ({
  anonymous: e.anonymous,
  minor: e.minor,
  hasSubject: e.claims.subject_name !== undefined,
  redacted: e.status === "redaction_ordered",
  present: Object.keys(e.claims),
});

async function custodyAsset(e: { evidence_id: string; documents_hash: string; metadata_hash: string }, ownerKey: string) {
  const asset_id = `praman-${e.evidence_id.toLowerCase()}-${Date.now().toString(36)}`;
  await createAsset({ asset_id, creator_did: did(ownerKey), owner_did: did(ownerKey), metadata_hash: e.metadata_hash, media_hash: e.documents_hash, metadata_uri: `esakshya://vault/${e.evidence_id}` });
  return asset_id;
}

// Present the credential to one audience under the disclosure policy, bound to a fresh challenge.
async function presentTo(e: EvidenceRecord, audience: Audience, courtKey?: string): Promise<Presented> {
  const disclosed = disclosedFor(audience, policyInput(e));
  const nonce = randomBytes(9).toString("base64url");
  const aud = audience === "court" ? audienceOf(courtKey!) : `praman-${audience}`;
  const p = await present({ credential_id: e.credential_id, holder_did: did(e.holder), disclose: disclosed, nonce, audience: aud }, e.credential);
  const pr: Presented = { audience, to: courtKey ?? audience, nonce, aud, disclosed, presentation: p.presentation, at: now() };
  pr.verify = await verifyNow(p.presentation, nonce, aud);
  return pr;
}

export type FileInput = {
  case_id: string;
  type: string;
  title: string;
  description: string;
  location?: string;
  captured_at?: string;
  metadata: Record<string, string>;
  subject?: { name?: string; age?: number };
  file: { buf: Buffer; name: string; mime: string };
  agencyKey?: string;
  submitterKey?: string;
  hideIdentity: boolean;
  supersedes?: EvidenceRecord;
};

export async function fileEvidence(input: FileInput) {
  const { c } = await mustCase(input.case_id);
  const cur = latest(c);
  if (cur.claims.status === "judged") throw new FlowError("This case is closed", 409);
  if (!EVIDENCE_TYPES.includes(input.type)) throw new FlowError("Unknown evidence type");
  const issuerKey = input.agencyKey ?? c.agency; // people's filings are signed by the case's agency
  const filedby = input.agencyKey ?? input.submitterKey;
  const holderKey = filedby ?? issuerKey;
  const minor = input.subject?.age !== undefined && input.subject.age < 18;

  // 1. Deposit in the government vault: content hash, metadata record, s.63 certificate, custody log.
  const rec = await deposit({
    case_id: input.case_id,
    type: input.type as EvidenceType,
    title: input.title,
    file: input.file,
    captured_at: input.captured_at || now(),
    captured_by: name(issuerKey),
    metadata: input.metadata,
  });

  // 2. Sign the envelope. Identifying fields are SD claims; the policy decides who sees them.
  const version = (input.supersedes?.version ?? 0) + 1;
  const claims: Record<string, unknown> = {
    evidence_id: rec.evidence_id,
    case_id: input.case_id,
    type: input.type,
    title: input.title,
    captured_at: rec.captured_at.replace(/\.\d+Z$/, "Z"),
    documents_hash: rec.file.sha256,
    metadata_hash: rec.metadata_hash,
    version,
    description: input.description,
    vault_uri: `esakshya://vault/${rec.evidence_id}`,
  };
  if (rec.section63) claims.section63_hash = rec.section63.text_hash;
  if (input.supersedes) claims.supersedes = input.supersedes.credential_id;
  if (input.location) claims.location = input.location;
  if (filedby) claims.filedby = did(filedby);
  if (input.subject?.name) claims.subject_name = input.subject.name;
  if (input.subject?.age !== undefined) {
    claims.subject_age = input.subject.age;
    claims.subject_is_minor = minor;
  }
  const res = await issue({ issuer_did: did(issuerKey), schema_id: SCHEMAS.evidence, holder_did: did(holderKey), claims: claims as Record<string, string | number> });
  await vaultCustody(rec.evidence_id, "credential issued", name(issuerKey), `Sethu credential ${res.credential_id}`);

  // 3. Chain of custody on Sethu: the item is registered to the agency, then handed to the court.
  const court = courtKeyOf(String(cur.claims.court));
  const custody_asset = await custodyAsset({ evidence_id: rec.evidence_id, documents_hash: rec.file.sha256, metadata_hash: rec.metadata_hash }, issuerKey);
  await transferAsset(custody_asset, did(court), did(issuerKey));
  await vaultCustody(rec.evidence_id, "handed to court", name(court), `On-chain custody asset ${custody_asset} transferred to ${name(court)}`);

  const ev: EvidenceRecord = {
    id: rid(),
    evidence_id: rec.evidence_id,
    case_id: input.case_id,
    type: input.type,
    title: input.title,
    version,
    supersedes: input.supersedes?.credential_id,
    issuer: issuerKey,
    holder: holderKey,
    filedby,
    anonymous: input.hideIdentity || !filedby,
    minor,
    claims,
    credential_id: res.credential_id,
    credential: res.credential,
    custody_asset,
    presentations: [],
    status: "filed",
    rulings: [],
    filed_at: now(),
  };

  // 4. Filing = presenting to the court hearing the case.
  ev.presentations.push(await presentTo(ev, "court", court));

  const all = await getEvidence();
  if (input.supersedes) {
    const old = all.find((x) => x.id === input.supersedes!.id);
    if (old) {
      await setStatus(old.credential_id, "revoke");
      old.status = "superseded";
      await logEvent({ actor: issuerKey, type: "revoke", summary: `${old.evidence_id} v${old.version} superseded by the corrected ${rec.evidence_id} v${version}: old credential revoked` });
    }
  }
  all.push(ev);
  await saveEvidence(all);
  await logEvent({
    actor: issuerKey,
    type: "issue",
    ok: true,
    summary: `${name(issuerKey)} signed ${TYPE_FIELDS[input.type].label.toLowerCase()} ${rec.evidence_id} for ${input.case_id}${ev.anonymous ? " (filer anonymous)" : ` filed by ${name(filedby)}`}${minor ? "; subject is a minor" : ""}`,
  });
  await logEvent({ actor: "sethu", type: "asset", ok: true, summary: `Custody of ${rec.evidence_id} recorded on chain: ${name(issuerKey)} → ${name(court)}` });
  const cp = ev.presentations[0];
  await logEvent({ actor: holderKey === issuerKey && !filedby ? "anonymous" : holderKey, type: "present", ok: cp.verify?.valid, checks: cp.verify?.checks, summary: `Presented ${rec.evidence_id} to the ${name(court)}: disclosed ${cp.disclosed.join(", ") || "nothing optional"}` });
  return ev;
}

async function mustEvidence(id: string) {
  const all = await getEvidence();
  const e = all.find((x) => x.id === id || x.evidence_id === id);
  if (!e) throw new FlowError("Evidence not found", 404);
  return { all, e };
}

// Re-verify what an audience holds (and re-hash the vault content) right now.
export async function verifyEvidence(id: string, actorKey: string) {
  const { all, e } = await mustEvidence(id);
  const aud = audienceFor(actorKey, e, (await mustCase(e.case_id)).c);
  let pr = e.presentations.filter((p) => p.audience === aud).at(-1);
  if (!pr || (aud !== "court" && e.status === "redaction_ordered" && pr.disclosed.includes("description"))) {
    pr = await presentTo(e, aud as Audience, aud === "court" ? courtKeyOf(String(latest((await mustCase(e.case_id)).c).claims.court)) : undefined);
    e.presentations.push(pr);
  } else {
    pr.verify = await verifyNow(pr.presentation, pr.nonce, pr.aud);
  }
  await saveEvidence(all);
  await logEvent({ actor: actorKey, type: "verify", ok: pr.verify?.valid, checks: pr.verify?.checks, summary: `${name(actorKey)} verified ${e.evidence_id} (${AUDIENCE_LABEL[aud as Audience] ?? aud} view): ${pr.verify?.valid ? "valid" : "invalid"}` });
  return e;
}

// Attack demo: the court's presentation replayed at the other court.
export async function replayEvidence(id: string) {
  const { e } = await mustEvidence(id);
  const pr = e.presentations.filter((p) => p.audience === "court").at(-1);
  if (!pr) throw new FlowError("Nothing presented to a court yet", 409);
  const other = pr.to === "highCourt" ? "localCourt" : "highCourt";
  const r = await verifyNow(pr.presentation, randomBytes(9).toString("base64url"), audienceOf(other));
  await logEvent({ actor: other, type: "verify", ok: r.valid, checks: r.checks, summary: `${name(other)} tried ${e.evidence_id}'s proof that was made for the ${name(pr.to)}: ${r.valid ? "accepted" : "rejected"}` });
  return { court: name(other), ...r };
}

// A court order on a set of evidence: one signed Ruling credential, then each decision applied.
export async function issueRuling(courtKey: string, caseId: string, decisions: { evidence_id: string; decision: string }[], orderText: string) {
  const { c } = await mustCase(caseId);
  const cur = latest(c);
  if (cur.claims.status === "judged") throw new FlowError("The case is judged; evidence can no longer be ruled on", 409);
  if (courtKeyOf(String(cur.claims.court)) !== courtKey) throw new FlowError(`Only the ${cur.claims.court} can rule on this case now`, 403);
  if (!decisions.length) throw new FlowError("Choose a decision for at least one item");
  const all = await getEvidence();
  for (const d of decisions) {
    const e = all.find((x) => x.evidence_id === d.evidence_id && x.case_id === caseId && x.status !== "superseded");
    if (!e) throw new FlowError(`${d.evidence_id} is not live evidence in this case`);
    if (e.status === "rejected") throw new FlowError(`${d.evidence_id} was already rejected`, 409);
    if (!DECISIONS.includes(d.decision)) throw new FlowError(`Unknown decision ${d.decision}`);
  }

  const rulings = await getRulings();
  const ruling_id = `ORD-${caseId}-${rulings.filter((r) => r.case_id === caseId).length + 1}`;
  const order_hash = sha256Hex(Buffer.from(orderText));
  const claims = { ruling_id, case_id: caseId, court: name(courtKey), date: now().replace(/\.\d+Z$/, "Z"), decisions: decisions.map((d) => `${d.evidence_id}=${d.decision}`), order_hash };
  const res = await issue({ issuer_did: did(courtKey), schema_id: SCHEMAS.ruling, holder_did: did(courtKey), claims: claims as unknown as Record<string, string | number> });
  rulings.push({ ruling_id, case_id: caseId, court: courtKey, decisions, order_text: orderText, order_hash, credential_id: res.credential_id, credential: res.credential, issued_at: now() });
  await saveRulings(rulings);
  await logEvent({ actor: courtKey, type: "issue", ok: true, summary: `${name(courtKey)} signed order ${ruling_id} on ${decisions.length} item(s): ${claims.decisions.join(", ")}` });

  for (const d of decisions) {
    const e = all.find((x) => x.evidence_id === d.evidence_id && x.status !== "superseded")!;
    e.rulings.push({ ruling_id, decision: d.decision, court: courtKey, at: now() });
    e.status = d.decision as EvidenceRecord["status"];
    if (d.decision === "rejected") {
      await setStatus(e.credential_id, "revoke");
      await logEvent({ actor: courtKey, type: "revoke", summary: `${e.evidence_id} rejected under ${ruling_id}: credential revoked` });
    }
    if (d.decision === "redaction_ordered") e.presentations = e.presentations.filter((p) => p.audience === "court");
    await vaultCustody(e.evidence_id, `court order: ${d.decision.replace("_", " ")}`, name(courtKey), `${ruling_id} (Sethu ${res.credential_id})`);
  }
  await saveEvidence(all);
  return rulings.at(-1)!;
}

// The agency re-files an item the court sent back for correction; the new version supersedes it.
export async function refile(id: string, agencyKey: string, input: Omit<FileInput, "case_id" | "type" | "agencyKey" | "supersedes" | "hideIdentity">) {
  const { e } = await mustEvidence(id);
  if (e.status !== "correction_ordered") throw new FlowError("The court has not ordered a correction for this item", 409);
  if (e.issuer !== agencyKey) throw new FlowError("Only the agency that signed it can re-file it", 403);
  return fileEvidence({ ...input, case_id: e.case_id, type: e.type, agencyKey, supersedes: e, hideIdentity: e.anonymous, submitterKey: e.filedby !== agencyKey ? e.filedby : undefined });
}

// Who is looking decides which presentation they get.
function audienceFor(viewerKey: string, e: EvidenceRecord, c: CaseRecord): Audience | "issuer" | "holder" {
  const v = byKey(viewerKey);
  if (!v) return "public";
  if (v.kind === "court") return "court";
  if (viewerKey === e.issuer) return "issuer";
  if (viewerKey === e.holder || viewerKey === e.filedby) return "holder";
  if (v.kind === "people" && (c.plaintiff === viewerKey || c.defendant === viewerKey)) return "opposing_party";
  return "public";
}

// Ensures a presentation exists for this audience and returns what that audience may see.
export async function evidenceView(e: EvidenceRecord, viewerKey: string | undefined, c: CaseRecord) {
  const aud = viewerKey ? audienceFor(viewerKey, e, c) : "public";
  const full = aud === "issuer" || aud === "holder";
  let pr: Presented | undefined;
  if (!full) {
    pr = e.presentations.filter((p) => p.audience === aud).at(-1);
    if (!pr && e.status !== "superseded") {
      try {
        pr = await presentTo(e, aud as Audience, aud === "court" ? courtKeyOf(String(latest(c).claims.court)) : undefined);
        const all = await getEvidence();
        all.find((x) => x.id === e.id)?.presentations.push(pr);
        await saveEvidence(all);
      } catch {}
    }
  }
  const policy = AUDIENCES.map((a) => ({ audience: a, decisions: decide(a, policyInput(e)) }));
  return {
    id: e.id,
    evidence_id: e.evidence_id,
    case_id: e.case_id,
    type: e.type,
    type_label: TYPE_FIELDS[e.type]?.label ?? e.type,
    title: e.title,
    version: e.version,
    supersedes: e.supersedes,
    issuer: e.issuer,
    issuer_label: name(e.issuer),
    status: e.status,
    rulings: e.rulings.map((r) => ({ ...r, court_label: name(r.court) })),
    minor: aud === "court" || full ? e.minor : undefined,
    anonymous: e.anonymous,
    credential_id: e.credential_id,
    custody_asset: e.custody_asset,
    filed_at: e.filed_at,
    audience: aud,
    // What this viewer actually holds: the full credential (issuer/holder) or a presentation.
    artifact: full ? { kind: "credential" as const, token: e.credential } : pr ? { kind: "presentation" as const, token: pr.presentation, nonce: pr.nonce, aud: pr.aud, disclosed: pr.disclosed, verify: pr.verify, at: pr.at } : null,
    claims_seen: full ? e.claims : pr?.verify?.claims,
    policy,
  };
}

export async function evidenceFor(caseId: string | undefined, viewerKey: string | undefined) {
  const cases = await getCases();
  const all = (await getEvidence()).filter((e) => !caseId || e.case_id === caseId);
  const out = [];
  for (const e of all) {
    const c = cases.find((x) => x.case_id === e.case_id);
    if (c) out.push(await evidenceView(e, viewerKey, c));
  }
  return out;
}

export async function rulingsFor(caseId: string) {
  return (await getRulings()).filter((r) => r.case_id === caseId).map((r) => ({ ...r, court_label: name(r.court) }));
}

export async function vaultView(evidenceId: string, viewerKey: string) {
  const rec = await getRecord(evidenceId);
  if (!rec) throw new FlowError("No such vault record", 404);
  const v = byKey(viewerKey);
  if (!v || v.kind === "people") {
    const e = (await getEvidence()).find((x) => x.evidence_id === evidenceId);
    if (!e || (e.holder !== viewerKey && e.filedby !== viewerKey)) throw new FlowError("The vault is open to courts, agencies and the filer", 403);
  }
  return { ...rec, custody_check: checkCustody(rec), metadata_hash_check: metadataHashOf(rec) === rec.metadata_hash, canonical_metadata: canonical(rec.metadata) };
}

export async function registerPerson(agencyKey: string, label: string) {
  const clean = label.trim().slice(0, 20);
  if (clean.length < 2) throw new FlowError("Name must be 2–20 characters");
  const username = clean.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16);
  if (!username || byUsername(username)) throw new FlowError("That user name is taken; try a different name");
  const key = `p-${username}`;
  const didValue = await createDid(clean, "Human", "holder", newMockDid(key));
  const people = await readJson<Identity[]>("people", []);
  const id: Identity = { key, label: clean, kind: "people", username, did: didValue };
  people.push(id);
  await writeJson("people", people);
  const password = addUser(id);
  await logEvent({ actor: agencyKey, type: "did", ok: true, summary: `${name(agencyKey)} registered ${clean} with a new DID ${didValue}` });
  return { ...id, password };
}

export async function caseDetail(caseId: string) {
  const { c } = await mustCase(caseId);
  let custody: { owner: string; label: string; at?: number; hash: string; status: string }[] = [];
  if (c.asset) {
    try {
      custody = (await assetHistory(c.asset.asset_id)).map((h) => ({ ...h, label: labelOf(h.owner) }));
    } catch {}
  }
  return {
    ...c,
    plaintiff_label: name(c.plaintiff),
    defendant_label: name(c.defendant),
    agency_label: name(c.agency),
    versions: c.versions.map((v) => ({ ...v, issuer_label: name(v.issuer), copies: v.copies.map((x) => ({ holder: x.holder, credential_id: x.credential_id })) })),
    custody,
  };
}

export async function listCases() {
  return (await getCases()).map((c) => {
    const v = latest(c);
    return {
      case_id: c.case_id,
      title: c.title,
      status: String(v.claims.status),
      court: String(v.claims.court),
      version: v.version,
      issuer_label: name(v.issuer),
      plaintiff: c.plaintiff,
      defendant: c.defendant,
      plaintiff_label: name(c.plaintiff),
      defendant_label: name(c.defendant),
      winner: v.claims.winner as string | undefined,
      asset: c.asset?.name,
      updated_at: v.issued_at,
    };
  });
}

export async function wallet(key: string) {
  const cases = (await getCases()).filter((c) => c.plaintiff === key || c.defendant === key);
  const mine = (await getEvidence()).filter((e) => e.holder === key || e.filedby === key);
  const evidence = [];
  for (const e of mine) {
    const c = (await getCases()).find((x) => x.case_id === e.case_id);
    if (c) evidence.push(await evidenceView(e, key, c));
  }
  return {
    cases: cases.map((c) => {
      const v = latest(c);
      return { case_id: c.case_id, title: c.title, role: c.plaintiff === key ? "plaintiff" : "defendant", other: name(c.plaintiff === key ? c.defendant : c.plaintiff), status: v.claims.status, court: v.claims.court, version: v.version, issuer: name(v.issuer), judgment: v.claims.judgment, winner: v.claims.winner, versions: c.versions.length, opened_at: c.versions[0].issued_at, updated_at: v.issued_at, credential_id: v.copies.find((x) => x.holder === key)?.credential_id };
    }),
    evidence,
  };
}

// The holder's own Case credential, for the audit view.
export async function caseCredentialFor(caseId: string, viewerKey: string, version?: number) {
  const { c } = await mustCase(caseId);
  const v = version ? c.versions.find((x) => x.version === version) : latest(c);
  if (!v) throw new FlowError("No such version", 404);
  const viewer = byKey(viewerKey);
  // Parties get their own copy; courts and agencies inspect the plaintiff's copy (they're on the trail).
  const copy = v.copies.find((x) => x.holder === viewerKey) ?? (viewer && viewer.kind !== "people" ? v.copies[0] : undefined);
  if (!copy) throw new FlowError("Only parties, courts and agencies can open the full Case credential", 403);
  return { kind: "credential" as const, token: copy.credential, version: v.version, issuer_label: name(v.issuer), revoked: v.revoked };
}

export async function rulingCredential(rulingId: string) {
  const r = (await getRulings()).find((x) => x.ruling_id === rulingId);
  if (!r) throw new FlowError("No such order", 404);
  return { kind: "credential" as const, token: r.credential, order_text: r.order_text };
}

export async function fileFor(cid: string) {
  if (!cidOf(`ipfs://${cid}`)) throw new FlowError("Bad CID");
  return readFile(cid);
}

export async function resetDemo() {
  for (const n of ["cases", "evidence", "rulings", "events", "mock-status", "mock-assets"]) await writeJson(n, n.startsWith("mock") ? {} : []);
  await fs.rm(path.join(process.cwd(), "data", "vault"), { recursive: true, force: true });
  await logEvent({ actor: "sethu", type: "reset", summary: "Demo reset" });
}
