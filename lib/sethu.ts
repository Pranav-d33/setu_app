// Server-only adapter for the Sethu API. The API key never leaves the server.
// SETHU_MOCK=1 swaps in a local fake so screens can be built before approvals land.
import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { kvGet, kvSet } from "./kv";

const API = process.env.SETHU_API ?? "https://api.13-126-76-180.sslip.io";
const KEY = process.env.SETHU_API_KEY ?? "";
export const MOCK = process.env.SETHU_MOCK === "1" || !KEY;

export class SethuUnavailable extends Error {
  constructor(message: string, public retryAfter?: number) {
    super(message);
  }
}

export class SethuError extends Error {
  constructor(message: string, public status: number, public body: unknown) {
    super(message);
  }
}

export type VerifyReport = {
  valid: boolean;
  checks?: unknown;
  claims?: Record<string, unknown>;
  [k: string]: unknown;
};

export type IssueResult = { credential_id: string; credential: string; format: string };

// Space calls out so one team stays well under ~60 requests a minute.
let lastCall = 0;
const MIN_GAP_MS = 1100;
let blockedUntil = 0;

// Demo switch: makes every call fail as if Sethu were down, to show the "change nothing" rule.
// Kept in storage so every server instance sees it.
export const setSimulateDown = (on: boolean) => kvSet("sethu-down", on ? "1" : "0");
export const isSimulatingDown = async () => (await kvGet("sethu-down")) === "1";
async function guardDown() {
  if (await isSimulatingDown()) throw new SethuUnavailable("Sethu unreachable (simulated)", 10);
}

async function call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const now = Date.now();
  if (now < blockedUntil) {
    throw new SethuUnavailable("Rate limited by Sethu", Math.ceil((blockedUntil - now) / 1000));
  }
  const wait = lastCall + MIN_GAP_MS - now;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();

  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${KEY}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
  } catch (e) {
    throw new SethuUnavailable(`Sethu unreachable: ${(e as Error).message}`);
  }

  if (res.status === 429 || res.status >= 500) {
    const retryAfter = Number(res.headers.get("Retry-After") ?? 30);
    if (res.status === 429) blockedUntil = Date.now() + retryAfter * 1000;
    throw new SethuUnavailable(`Sethu returned ${res.status}`, retryAfter);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new SethuError(`Sethu ${method} ${path} failed: ${res.status}`, res.status, data);
  return data as T;
}

// ---------- mock ----------
// Credentials are base64url(payload).hmac, so a one-character edit fails "signature".
const MOCK_SECRET = "raahat-mock-secret";
// Persisted so a dev-server restart mid-demo doesn't un-revoke anything.
type MockState = "active" | "suspended" | "revoked";
const MOCK_FILE = path.join(process.cwd(), "data", "mock-status.json");
const mockStatus = {
  all(): Record<string, MockState> {
    try {
      return JSON.parse(readFileSync(MOCK_FILE, "utf8"));
    } catch {
      return {};
    }
  },
  get(id: string): MockState | undefined {
    return this.all()[id];
  },
  set(id: string, st: MockState) {
    const all = this.all();
    all[id] = st;
    mkdirSync(path.dirname(MOCK_FILE), { recursive: true });
    writeFileSync(MOCK_FILE, JSON.stringify(all));
  },
};
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const sign = (s: string) => createHmac("sha256", MOCK_SECRET).update(s).digest("base64url");

function mockIssue(input: IssueInput): IssueResult {
  const credential_id = `urn:uuid:${randomUUID()}`;
  const payload = b64(JSON.stringify({ ...input, credential_id, kind: "vc" }));
  mockStatus.set(credential_id, "active");
  return { credential_id, credential: `${payload}.${sign(payload)}`, format: "vc+sd-jwt" };
}

type MockBody = {
  kind: "vc" | "vp";
  issuer_did: string;
  holder_did: string;
  schema_id: string;
  credential_id: string;
  claims: Record<string, unknown>;
  valid_until?: string;
  disclose: string[];
  nonce?: string;
  audience?: string;
};

function mockVerify(credential: string, nonce?: string, audience?: string): VerifyReport {
  const checks: { name: string; passed: boolean }[] = [];
  const [payload, sig] = credential.trim().split(".");
  let body: MockBody | null = null;
  try {
    body = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {}
  checks.push({ name: "format", passed: !!body });
  checks.push({ name: "signature", passed: !!body && sign(payload) === sig });
  if (!body || sign(payload) !== sig) return { valid: false, checks };
  for (const name of ["issuer_did_active", "issuer_approved", "schema_match"]) checks.push({ name, passed: true });

  const until = body.valid_until ? Date.parse(body.valid_until) : Infinity;
  checks.push({ name: "validity_period", passed: Date.now() < until });
  const st = mockStatus.get(body.credential_id) ?? "active";
  checks.push({ name: "revocation_status", passed: st !== "revoked" });
  checks.push({ name: "suspension_status", passed: st !== "suspended" });
  if (body.kind === "vp" || nonce || audience) {
    checks.push({ name: "holder_binding", passed: body.kind === "vp" && body.nonce === nonce && body.audience === audience });
  }
  const b = body;
  const claims =
    b.kind === "vp" ? Object.fromEntries(b.disclose.map((k: string) => [k, b.claims[k]])) : b.claims;
  return { valid: checks.every((c) => c.passed), checks, claims, issuer: b.issuer_did, holder: b.holder_did, schema_id: b.schema_id, credential_id: b.credential_id };
}

function mockPresent(credential: string, p: PresentInput) {
  const [payload] = credential.split(".");
  const body = JSON.parse(Buffer.from(payload, "base64url").toString());
  const vp = b64(JSON.stringify({ ...body, kind: "vp", ...p }));
  return { presentation: `${vp}.${sign(vp)}`, format: "vp+jwt" };
}

// ---------- public API ----------
export type IssueInput = {
  issuer_did: string;
  schema_id: string;
  holder_did: string;
  claims: Record<string, string | number>;
  valid_until?: string;
};

export type PresentInput = {
  credential_id: string;
  holder_did: string;
  disclose: string[];
  nonce: string;
  audience: string;
};

export async function issue(input: IssueInput): Promise<IssueResult> {
  await guardDown();
  if (MOCK) return mockIssue(input);
  return call<IssueResult>("POST", "/v1/credentials", input);
}

export async function verify(credential: string, nonce?: string, audience?: string): Promise<VerifyReport> {
  await guardDown();
  if (MOCK) return mockVerify(credential, nonce, audience);
  return call<VerifyReport>("POST", "/v1/verify", { credential, nonce, audience }, false);
}

export async function setStatus(credentialId: string, action: "revoke" | "suspend" | "reinstate") {
  await guardDown();
  if (MOCK) {
    mockStatus.set(credentialId, action === "revoke" ? "revoked" : action === "suspend" ? "suspended" : "active");
    return { ok: true };
  }
  return call("POST", `/v1/credentials/${encodeURIComponent(credentialId)}/${action}`, {});
}

// `credential` is only needed by the mock, which has no server-side copy.
export async function present(input: PresentInput, credential: string) {
  await guardDown();
  if (MOCK) return mockPresent(credential, input);
  return call<{ presentation: string; format: string }>("POST", "/v1/presentations", input);
}

// Registers a new person's DID (Sethu holds the key). Counts against the team's DID quota.
export async function createDid(label: string, subject_type: "Human" | "Organization", role: "holder" | "issuer", mockDid: string): Promise<string> {
  await guardDown();
  if (MOCK) return mockDid;
  return (await call<{ did: string }>("POST", "/v1/dids", { subject_type, role, label })).did;
}

// Raw passthrough of Sethu's public documents, so the browser can check them itself.
export async function sethuRaw(pathname: string, auth: boolean): Promise<{ status: number; body: string; type: string; url: string }> {
  await guardDown();
  const url = API + pathname;
  const res = await fetch(url, { headers: auth ? { Authorization: `Bearer ${KEY}` } : {}, signal: AbortSignal.timeout(15000), cache: "no-store" });
  return { status: res.status, body: await res.text(), type: res.headers.get("content-type") ?? "text/plain", url };
}
export const SETHU_API = API;

// ---------- assets: on-chain custody of a disputed item ----------
export type Asset = {
  asset_id: string;
  current_owner_id: string;
  creator_id: string;
  creation_event_hash: string;
  latest_event_hash: string;
  metadata_hash: string;
  metadata_uri?: string | null;
};
export type AssetEvent = { event_hash: string; status: string; event: Record<string, unknown> };

const MOCK_ASSETS = path.join(process.cwd(), "data", "mock-assets.json");
type MockAsset = Asset & { history: { owner: string; at: number; hash: string }[] };
function mockAssets(): Record<string, MockAsset> {
  try {
    return JSON.parse(readFileSync(MOCK_ASSETS, "utf8"));
  } catch {
    return {};
  }
}
function saveMockAssets(a: Record<string, MockAsset>) {
  mkdirSync(path.dirname(MOCK_ASSETS), { recursive: true });
  writeFileSync(MOCK_ASSETS, JSON.stringify(a, null, 2));
}
const fakeHash = () => "0x" + randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");

export async function createAsset(input: { asset_id: string; creator_did: string; owner_did: string; metadata_hash: string; media_hash: string; metadata_uri?: string }): Promise<Asset> {
  await guardDown();
  if (MOCK) {
    const all = mockAssets();
    const h = fakeHash();
    all[input.asset_id] = {
      asset_id: input.asset_id,
      creator_id: input.creator_did,
      current_owner_id: input.owner_did,
      creation_event_hash: h,
      latest_event_hash: h,
      metadata_hash: input.metadata_hash,
      metadata_uri: input.metadata_uri,
      history: [{ owner: input.owner_did, at: Date.now(), hash: h }],
    };
    saveMockAssets(all);
    return all[input.asset_id];
  }
  return call<Asset>("POST", "/v1/assets", input);
}

export async function transferAsset(assetId: string, newOwner: string, expectedOwner: string): Promise<Asset> {
  await guardDown();
  if (MOCK) {
    const all = mockAssets();
    const a = all[assetId];
    if (!a) throw new SethuError("asset not found", 404, {});
    if (a.current_owner_id !== expectedOwner) throw new SethuError("owner changed", 409, { error: { message: "current owner is not the expected owner" } });
    const h = fakeHash();
    a.current_owner_id = newOwner;
    a.latest_event_hash = h;
    a.history.push({ owner: newOwner, at: Date.now(), hash: h });
    saveMockAssets(all);
    return a;
  }
  return call<Asset>("POST", `/v1/assets/${encodeURIComponent(assetId)}/transfer`, { new_owner_did: newOwner, expected_owner_did: expectedOwner });
}

export async function assetHistory(assetId: string): Promise<{ owner: string; at?: number; hash: string; status: string }[]> {
  await guardDown();
  if (MOCK) return (mockAssets()[assetId]?.history ?? []).map((h) => ({ ...h, status: "committed (mock)" }));
  const res = await call<{ events: AssetEvent[] }>("GET", `/v1/assets/${encodeURIComponent(assetId)}/history`);
  // Each stored event is { body: { event_type, created_at, payload: { <EventType>: {...} } }, signatures }.
  return res.events.map((e) => {
    const body = (e.event.body ?? e.event) as { event_type?: string; created_at?: number; payload?: Record<string, Record<string, unknown>> };
    const inner = body.payload ? Object.values(body.payload)[0] ?? {} : {};
    const owner = String(inner.initial_owner_id ?? inner.new_owner_id ?? inner.to_owner_id ?? inner.new_owner_did ?? inner.owner_id ?? "?");
    return { owner, at: body.created_at, hash: e.event_hash, status: `${body.event_type ?? "event"} · ${e.status}` };
  });
}

// Sethu's report: checks[] of { name, passed, detail }, in a fixed order.
export type ReportCheck = { name: string; passed: boolean; detail?: string };
export const checksOf = (report: VerifyReport): ReportCheck[] => (Array.isArray(report.checks) ? (report.checks as ReportCheck[]) : []);
export const failedChecks = (report: VerifyReport) => checksOf(report).filter((c) => !c.passed).map((c) => c.name);

// Registry status for the Sethu screen: schema and issuer approvals. Cached for 30 s.
export type RegistryRow = { issuer: string; schema_id: string; schema: string; approval: string };
let registryCache: { at: number; data: RegistryRow[] } | null = null;

export async function registryStatus(pairs: { issuer: string; did: string; schema_id: string }[]): Promise<RegistryRow[]> {
  if (MOCK) return pairs.map((p) => ({ issuer: p.issuer, schema_id: p.schema_id, schema: "active (mock)", approval: "Approved (mock)" }));
  if (registryCache && Date.now() - registryCache.at < 30_000) return registryCache.data;
  const schemaStatus: Record<string, string> = {};
  const data: RegistryRow[] = [];
  for (const p of pairs) {
    if (!schemaStatus[p.schema_id]) {
      try {
        schemaStatus[p.schema_id] = (await call<{ status: string }>("GET", `/v1/schemas/${encodeURIComponent(p.schema_id)}`)).status;
      } catch (e) {
        schemaStatus[p.schema_id] = e instanceof SethuError && e.status === 404 ? "not registered" : "unreachable";
      }
    }
    let approval = "unknown";
    try {
      approval = (await call<{ status: string }>("GET", `/v1/issuers/${p.did}/schemas/${encodeURIComponent(p.schema_id)}`)).status;
    } catch (e) {
      approval = e instanceof SethuError && e.status === 404 ? "not requested" : "unreachable";
    }
    data.push({ issuer: p.issuer, schema_id: p.schema_id, schema: schemaStatus[p.schema_id], approval });
  }
  registryCache = { at: Date.now(), data };
  return data;
}
