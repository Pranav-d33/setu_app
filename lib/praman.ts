// Praman flows. Four issuers act on one case: an agency files evidence and opens the case,
// the Local Court and the High Court re-issue it as it moves, and the judgment closes it.
import "server-only";
import { randomBytes } from "node:crypto";
import { assetHistory, checksOf, createAsset, issue, present, setStatus, transferAsset, verify } from "./sethu";
import { byKey, labelOf, SCHEMAS, type IdKey } from "./identities";
import { cidOf, readFile, sha256Hex, storeFile } from "./files";
import { getCases, getEvidence, logEvent, saveCases, saveEvidence, writeJson, type CaseRecord, type CaseVersion, type EvidenceRecord, type VerifyResult } from "./db";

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

  const evidence = (await getEvidence()).filter((e) => e.case_id === caseId && e.status === "admissible").map((e) => e.credential_id);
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

export async function fileEvidence(input: {
  case_id: string;
  description: string;
  file: { buf: Buffer; name: string };
  agencyKey?: string; // set when an agency files directly
  submitterKey?: string; // the person filing, if known
  hideIdentity: boolean;
}) {
  const { c } = await mustCase(input.case_id);
  const cur = latest(c);
  if (cur.claims.status === "judged") throw new FlowError("This case is closed", 409);
  const issuerKey = input.agencyKey ?? c.agency; // people's filings are signed by the case's agency
  const filedby = input.agencyKey ?? input.submitterKey;
  const holderKey = filedby ?? issuerKey;

  const stored = await storeFile(input.file.buf, input.file.name);
  const claims: Record<string, string | boolean> = {
    case_id: input.case_id,
    date: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    documents_hash: stored.sha256,
    document_url: stored.uri,
    description: input.description,
    is_valid: true,
  };
  if (filedby) claims.filedby = did(filedby);
  const res = await issue({ issuer_did: did(issuerKey), schema_id: SCHEMAS.evidence, holder_did: did(holderKey), claims: claims as Record<string, string | number> });

  // Filing = presenting to the court hearing the case, bound to that court's challenge.
  const court = courtKeyOf(String(cur.claims.court));
  const disclosed = ["document_url", ...(filedby && !input.hideIdentity ? ["filedby"] : [])];
  const nonce = randomBytes(9).toString("base64url");
  const p = await present({ credential_id: res.credential_id, holder_did: did(holderKey), disclose: disclosed, nonce, audience: audienceOf(court) }, res.credential);

  const ev: EvidenceRecord = {
    id: rid(),
    case_id: input.case_id,
    description: input.description,
    issuer: issuerKey,
    holder: holderKey,
    filedby,
    anonymous: input.hideIdentity || !filedby,
    file: { name: input.file.name, ...stored },
    credential_id: res.credential_id,
    credential: res.credential,
    presented: { to: court, nonce, audience: audienceOf(court), disclosed, presentation: p.presentation },
    status: "admissible",
    filed_at: now(),
  };
  const all = await getEvidence();
  all.push(ev);
  await saveEvidence(all);
  await logEvent({
    actor: issuerKey,
    type: "issue",
    ok: true,
    summary: `${name(issuerKey)} signed evidence for ${input.case_id}: "${input.description}"${ev.anonymous ? " (filer hidden from the court)" : ` filed by ${name(filedby)}`}. File ${stored.mock ? "stored (mock IPFS)" : "pinned to IPFS"}.`,
  });
  await logEvent({ actor: holderKey === issuerKey && !filedby ? "anonymous" : holderKey, type: "present", summary: `Evidence presented to the ${name(court)}: disclosed ${disclosed.join(", ")}${ev.anonymous ? "; filedby withheld" : ""}` });
  return ev;
}

async function mustEvidence(id: string) {
  const all = await getEvidence();
  const e = all.find((x) => x.id === id);
  if (!e) throw new FlowError("Evidence not found", 404);
  return { all, e };
}

// The court verifies the holder's presentation with its own challenge and re-hashes the file.
export async function verifyEvidence(id: string, actorKey: string) {
  const { all, e } = await mustEvidence(id);
  e.verify = await verifyNow(e.presented.presentation, e.presented.nonce, e.presented.audience);
  try {
    const got = sha256Hex(await readFile(e.file.cid));
    e.rehash = { match: got === e.file.sha256, at: now(), got };
  } catch {
    e.rehash = undefined;
  }
  await saveEvidence(all);
  await logEvent({
    actor: actorKey,
    type: "verify",
    ok: e.verify.valid && e.rehash?.match !== false,
    checks: e.verify.checks,
    summary: `${name(actorKey)} verified evidence "${e.description}": ${e.verify.valid ? "valid" : "invalid"}${e.rehash ? (e.rehash.match ? ", file matches its hash" : ", FILE ALTERED since filing") : ""}`,
  });
  return e;
}

export async function ruleInadmissible(id: string, courtKey: string) {
  const { all, e } = await mustEvidence(id);
  const { c } = await mustCase(e.case_id);
  if (latest(c).claims.status === "judged") throw new FlowError("The case is judged; evidence can no longer be ruled on", 409);
  if (courtKeyOf(String(latest(c).claims.court)) !== courtKey) throw new FlowError(`Only the ${latest(c).claims.court} can rule on this evidence now`, 403);
  if (e.status === "inadmissible") throw new FlowError("Already ruled inadmissible", 409);
  await setStatus(e.credential_id, "revoke");
  e.status = "inadmissible";
  e.ruled_by = courtKey;
  await saveEvidence(all);
  await logEvent({ actor: courtKey, type: "revoke", summary: `${name(courtKey)} ruled evidence "${e.description}" inadmissible: credential revoked` });
  return verifyEvidence(id, courtKey);
}

// Attack demo: the same presentation shown to the other court.
export async function replayEvidence(id: string) {
  const { e } = await mustEvidence(id);
  const other = e.presented.to === "highCourt" ? "localCourt" : "highCourt";
  const r = await verifyNow(e.presented.presentation, randomBytes(9).toString("base64url"), audienceOf(other));
  await logEvent({ actor: other, type: "verify", ok: r.valid, checks: r.checks, summary: `${name(other)} tried a replayed evidence proof: ${r.valid ? "accepted" : "rejected"}` });
  return { court: name(other), ...r };
}

// ---------- views ----------

const strip = (e: EvidenceRecord, showFiler: boolean) => ({
  ...e,
  credential: undefined,
  presented: { ...e.presented, presentation: undefined },
  filedby: showFiler ? e.filedby : undefined,
  filedby_label: showFiler ? name(e.filedby) : undefined,
});

// Court and agency see evidence as presented: an anonymous filer's identity is never sent.
export async function evidenceFor(caseId: string | undefined, viewerKey: string) {
  const all = (await getEvidence()).filter((e) => !caseId || e.case_id === caseId);
  return all.map((e) => strip(e, !e.anonymous || e.filedby === viewerKey || e.holder === viewerKey));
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

export async function wallet(key: IdKey | string) {
  const cases = (await getCases()).filter((c) => c.plaintiff === key || c.defendant === key);
  const evidence = (await getEvidence()).filter((e) => e.holder === key || e.filedby === key);
  return {
    cases: cases.map((c) => {
      const v = latest(c);
      return { case_id: c.case_id, title: c.title, role: c.plaintiff === key ? "plaintiff" : "defendant", other: name(c.plaintiff === key ? c.defendant : c.plaintiff), status: v.claims.status, court: v.claims.court, version: v.version, issuer: name(v.issuer), judgment: v.claims.judgment, winner: v.claims.winner, versions: c.versions.length, opened_at: c.versions[0].issued_at, updated_at: v.issued_at };
    }),
    evidence: evidence.map((e) => strip(e, true)),
  };
}

export async function fileFor(cid: string) {
  if (!cidOf(`ipfs://${cid}`)) throw new FlowError("Bad CID");
  return readFile(cid);
}

export async function resetDemo() {
  for (const n of ["cases", "evidence", "events", "mock-status", "mock-assets"]) await writeJson(n, n.startsWith("mock") ? {} : []);
  await logEvent({ actor: "sethu", type: "reset", summary: "Demo reset" });
}
