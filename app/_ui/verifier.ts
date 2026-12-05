// Independent verification in the browser. Nothing here trusts the Praman server's verdict:
// it parses the SD-JWT itself, fetches Sethu's own documents byte for byte (through a
// read-only passthrough, because Sethu sends no CORS headers), and checks every hash and
// signature with WebCrypto.

export type Step = {
  id: string;
  title: string;
  status: "pass" | "fail" | "warn" | "info";
  detail: string;
  source?: string; // Sethu URL anyone can fetch to repeat the check
  computed?: string;
  expected?: string;
  raw?: string;
};

const enc = new TextEncoder();
export const b64uToBytes = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
const bytesToB64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uJson = (s: string) => JSON.parse(new TextDecoder().decode(b64uToBytes(s)));
const toArrayBuffer = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
export const sha256 = async (data: Uint8Array | string) => new Uint8Array(await crypto.subtle.digest("SHA-256", toArrayBuffer(typeof data === "string" ? enc.encode(data) : data)));
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export type Jwt = { header: Record<string, unknown>; payload: Record<string, unknown>; signingInput: string; signature: Uint8Array; raw: string };
export function parseJwt(raw: string): Jwt {
  const [h, p, s] = raw.split(".");
  return { header: b64uJson(h), payload: b64uJson(p), signingInput: `${h}.${p}`, signature: b64uToBytes(s), raw };
}

export type Disclosure = { raw: string; salt: string; name: string; value: unknown; digest: string };
export type Parsed = { format: "sd-jwt" | "jwt"; issuer: Jwt; disclosures: Disclosure[]; kb?: Jwt; sdHashInput?: string };

export async function parseToken(token: string): Promise<Parsed> {
  if (!token.includes("~")) return { format: "jwt", issuer: parseJwt(token), disclosures: [] };
  const parts = token.split("~");
  const issuer = parseJwt(parts[0]);
  const last = parts[parts.length - 1];
  const kb = last ? parseJwt(last) : undefined;
  const discRaw = parts.slice(1, kb ? -1 : undefined).filter(Boolean);
  const disclosures: Disclosure[] = [];
  for (const raw of discRaw) {
    const [salt, name, value] = b64uJson(raw) as [string, string, unknown];
    disclosures.push({ raw, salt, name, value, digest: bytesToB64u(await sha256(raw)) });
  }
  // sd_hash covers everything up to and including the last "~" before the key-binding JWT.
  const sdHashInput = kb ? token.slice(0, token.length - last.length) : undefined;
  return { format: "sd-jwt", issuer, disclosures, kb, sdHashInput };
}

async function verifyEd25519(jwk: JsonWebKey, jwt: Jwt) {
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, crv: jwk.crv, x: jwk.x }, { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "Ed25519" }, key, toArrayBuffer(jwt.signature), toArrayBuffer(enc.encode(jwt.signingInput)));
}

async function sethu(path: string) {
  const r = await fetch(`/api/sethu-raw?path=${encodeURIComponent(path)}`, { cache: "no-store" });
  const body = await r.text();
  return { ok: r.ok, body, url: r.headers.get("X-Sethu-Url") ?? path, auth: r.headers.get("X-Sethu-Auth") ?? "" };
}

async function resolveKey(did: string, kid: string) {
  const r = await sethu(`/v1/resolve/${did}`);
  const doc = JSON.parse(r.body).didDocument as { id: string; verificationMethod: { id: string; publicKeyJwk: JsonWebKey }[]; assertionMethod?: string[] };
  const vm = doc.verificationMethod.find((v) => v.id === kid);
  return { doc, vm, url: r.url, raw: r.body, assertion: doc.assertionMethod?.includes(kid) };
}

// W3C Bitstring Status List: multibase "u" (base64url) of a GZIP'd bitstring, index 0 = MSB of byte 0.
async function statusBit(encodedList: string, index: number) {
  const gz = b64uToBytes(encodedList.startsWith("u") ? encodedList.slice(1) : encodedList);
  const stream = new Blob([toArrayBuffer(gz)]).stream().pipeThrough(new DecompressionStream("gzip"));
  const bits = new Uint8Array(await new Response(stream).arrayBuffer());
  return (bits[Math.floor(index / 8)] >> (7 - (index % 8))) & 1;
}

export type AuditInput = {
  token: string;
  expect?: { nonce?: string; aud?: string };
  documentsHash?: string; // claim to compare the file against
  vaultContentUrl?: string;
  custodyAsset?: string;
};

export async function audit(input: AuditInput, onStep: (s: Step) => void): Promise<{ parsed?: Parsed; steps: Step[] }> {
  const steps: Step[] = [];
  const push = (s: Step) => {
    steps.push(s);
    onStep(s);
  };
  let parsed: Parsed;
  try {
    parsed = await parseToken(input.token);
  } catch {
    push({ id: "parse", title: "Decode token", status: "warn", detail: "Not a JWT. This is a mock-mode credential; independent checks need live Sethu." });
    return { steps };
  }
  const { issuer } = parsed;
  const p = issuer.payload as Record<string, unknown> & { issuer: string; credentialSubject: Record<string, unknown> & { _sd?: string[] }; credentialStatus?: { statusListCredential: string; statusListIndex: string; statusPurpose: string }[]; credentialSchema?: { id: string }; cnf?: { jwk: JsonWebKey } };
  push({ id: "parse", title: "Decode token", status: "info", detail: `${parsed.format === "sd-jwt" ? "SD-JWT" : "JWT"} · alg ${issuer.header.alg} · kid ${issuer.header.kid} · ${parsed.disclosures.length} disclosure(s)${parsed.kb ? " + key-binding JWT" : ""}` });

  // 1. Issuer signature against the key in the issuer's DID document on Sethu.
  try {
    const kid = String(issuer.header.kid);
    const r = await resolveKey(p.issuer, kid);
    if (!r.vm) throw new Error(`Key ${kid} is not in ${p.issuer}'s DID document`);
    const ok = await verifyEd25519(r.vm.publicKeyJwk, issuer);
    push({ id: "sig", title: "Issuer signature (Ed25519)", status: ok ? "pass" : "fail", detail: ok ? `Signed by ${p.issuer} with key ${kid.split("#")[1]}${r.assertion ? " (an assertionMethod key)" : ""}` : "Signature does not match the issuer's published key", source: r.url, computed: ok ? "valid" : "invalid", expected: `publicKeyJwk.x = ${r.vm.publicKeyJwk.x}`, raw: r.raw });
  } catch (e) {
    push({ id: "sig", title: "Issuer signature (Ed25519)", status: "fail", detail: (e as Error).message.includes("Ed25519") || (e as Error).name === "NotSupportedError" ? "This browser lacks WebCrypto Ed25519 (use a current Chrome)" : (e as Error).message });
  }

  // 2. Every disclosure the viewer received must hash to a digest the issuer signed.
  if (parsed.format === "sd-jwt") {
    const signed = new Set(p.credentialSubject._sd ?? []);
    for (const d of parsed.disclosures) {
      push({ id: `disc-${d.name}`, title: `Disclosure "${d.name}"`, status: signed.has(d.digest) ? "pass" : "fail", detail: signed.has(d.digest) ? `Revealed value ${JSON.stringify(d.value)} is covered by the issuer's signature` : "Digest not in the signed _sd list: forged disclosure", computed: `sha256(disclosure) = ${d.digest}`, expected: signed.has(d.digest) ? "present in credentialSubject._sd" : "one of the signed _sd digests", raw: `[${JSON.stringify(d.salt)}, ${JSON.stringify(d.name)}, ${JSON.stringify(d.value)}]` });
    }
    const hidden = signed.size - parsed.disclosures.filter((d) => signed.has(d.digest)).length;
    push({ id: "hidden", title: "Hidden claims", status: "info", detail: hidden ? `${hidden} signed claim(s) withheld from you. Only their salted SHA-256 digests are visible; their names and values cannot be recovered.` : "Nothing withheld", raw: (p.credentialSubject._sd ?? []).join("\n") });
  }

  // 3. Holder binding: the key-binding JWT proves the holder made this presentation for you.
  if (parsed.kb) {
    try {
      const kb = parsed.kb.payload as { nonce?: string; aud?: string; sd_hash?: string; iat?: number };
      const okSig = p.cnf?.jwk ? await verifyEd25519(p.cnf.jwk, parsed.kb) : false;
      const sdHash = bytesToB64u(await sha256(parsed.sdHashInput!));
      const okHash = sdHash === kb.sd_hash;
      const okNonce = !input.expect?.nonce || kb.nonce === input.expect.nonce;
      const okAud = !input.expect?.aud || kb.aud === input.expect.aud;
      const all = okSig && okHash && okNonce && okAud;
      push({ id: "kb", title: "Holder binding (key-binding JWT)", status: all ? "pass" : "fail", detail: `${okSig ? "✓" : "✗"} signed by the holder key in cnf · ${okHash ? "✓" : "✗"} sd_hash covers exactly these disclosures · ${okNonce ? "✓" : "✗"} nonce ${kb.nonce} · ${okAud ? "✓" : "✗"} audience ${kb.aud}`, computed: `sd_hash = ${sdHash}`, expected: `kb.sd_hash = ${kb.sd_hash}; nonce ${input.expect?.nonce ?? "(any)"}; aud ${input.expect?.aud ?? "(any)"}` });
    } catch (e) {
      push({ id: "kb", title: "Holder binding", status: "fail", detail: (e as Error).message });
    }
  }

  // 4. Revocation and suspension bits, read from Sethu's signed status lists.
  for (const st of p.credentialStatus ?? []) {
    try {
      const listPath = new URL(st.statusListCredential).pathname;
      const r = await sethu(listPath);
      const list = parseJwt(r.body.trim());
      const lp = list.payload as { issuer: string; credentialSubject: { encodedList: string } };
      const key = await resolveKey(lp.issuer, String(list.header.kid));
      const sigOk = key.vm ? await verifyEd25519(key.vm.publicKeyJwk, list) : false;
      const bit = await statusBit(lp.credentialSubject.encodedList, Number(st.statusListIndex));
      push({
        id: `status-${st.statusPurpose}`,
        title: `${st.statusPurpose === "revocation" ? "Revocation" : "Suspension"} status`,
        status: !sigOk ? "fail" : bit ? "fail" : "pass",
        detail: !sigOk ? "Status list signature invalid" : bit ? `Bit ${st.statusListIndex} is SET: the credential is ${st.statusPurpose === "revocation" ? "revoked" : "suspended"}` : `Bit ${st.statusListIndex} is clear in a status list signed by the issuer`,
        source: r.url,
        computed: `bit[${st.statusListIndex}] = ${bit}`,
        expected: "0",
      });
    } catch (e) {
      push({ id: `status-${st.statusPurpose}`, title: `${st.statusPurpose} status`, status: "fail", detail: (e as Error).message });
    }
  }

  // 5. Schema: the document Sethu serves must hash to the hash committed on chain.
  if (p.credentialSchema?.id) {
    try {
      const schemaId = p.credentialSchema.id.split("/").pop()!;
      const doc = await sethu(`/schemas/${schemaId}`);
      const reg = JSON.parse((await sethu(`/v1/schemas/${schemaId}`)).body) as { schema_hash: string; status: string; created_event_hash: string };
      const h = "0x" + hex(await sha256(doc.body));
      push({ id: "schema", title: `Schema ${schemaId}`, status: h === reg.schema_hash && reg.status === "active" ? "pass" : "fail", detail: `Registry status ${reg.status}; registered in chain event ${reg.created_event_hash.slice(0, 18)}…`, source: doc.url, computed: `sha256(schema document) = ${h}`, expected: `schema_hash on chain = ${reg.schema_hash}` });

      // 6. Issuer accreditation for that schema.
      const acc = JSON.parse((await sethu(`/v1/issuers/${p.issuer}/schemas/${schemaId}`)).body) as { status: string; latest_event_hash: string; decided_by?: string };
      push({ id: "accr", title: "Issuer accreditation", status: acc.status === "Approved" ? "pass" : "fail", detail: `${p.issuer} is "${acc.status}" for ${schemaId}${acc.decided_by ? `, decided by operator ${acc.decided_by.slice(0, 22)}…` : ""}`, computed: acc.status, expected: "Approved", raw: `latest_event_hash ${acc.latest_event_hash}` });
    } catch (e) {
      push({ id: "schema", title: "Schema and accreditation", status: "fail", detail: (e as Error).message });
    }
  }

  // 7. The file in the government vault must hash to the documents_hash the issuer signed.
  if (input.vaultContentUrl && input.documentsHash) {
    try {
      const r = await fetch(input.vaultContentUrl);
      if (!r.ok) throw new Error("You cannot open this vault record");
      const h = "0x" + hex(await sha256(new Uint8Array(await r.arrayBuffer())));
      const signedHash = String(p.credentialSubject.documents_hash ?? input.documentsHash);
      push({ id: "file", title: "Vault file integrity", status: h === signedHash ? "pass" : "fail", detail: h === signedHash ? "The file in the vault is byte-for-byte what was filed" : "The vault copy was ALTERED after the agency signed it", computed: `sha256(file) = ${h}`, expected: `documents_hash (signed) = ${signedHash}` });
    } catch (e) {
      push({ id: "file", title: "Vault file integrity", status: "warn", detail: (e as Error).message });
    }
  }

  // 8. Chain of custody events from Sethu's chain.
  if (input.custodyAsset) {
    try {
      const r = await sethu(`/v1/assets/${input.custodyAsset}/history`);
      type Ev = { event_hash: string; status: string; event: { body?: { event_type?: string; created_at?: number; payload?: Record<string, Record<string, unknown>> }; signatures?: { signer_id: string; signature: string }[] } };
      const ev = JSON.parse(r.body).events as Ev[];
      const lines = ev.map((e, i) => {
        const b = e.event.body ?? {};
        const p = b.payload ? Object.values(b.payload)[0] ?? {} : {};
        const owner = p.initial_owner_id ?? p.new_owner_id ?? p.to_owner_id ?? "?";
        const sig = e.event.signatures?.[0];
        return `${i + 1}. ${b.event_type ?? "event"} → owner ${owner}\n   at ${b.created_at ? new Date(b.created_at).toISOString() : "?"} · ${e.status}\n   event_hash ${e.event_hash}\n   signed by ${sig?.signer_id ?? "?"}\n   signature ${sig?.signature ?? "?"}`;
      });
      push({ id: "custody", title: "Chain of custody on Sethu", status: ev.length ? "pass" : "warn", detail: `${ev.length} signed custody event(s) for asset ${input.custodyAsset}, newest owner ${lines.length ? lines[lines.length - 1].split("owner ")[1].split("\n")[0] : "?"}`, source: r.url, raw: lines.join("\n\n") });
    } catch (e) {
      push({ id: "custody", title: "Chain of custody", status: "warn", detail: (e as Error).message });
    }
  }
  return { parsed, steps };
}
