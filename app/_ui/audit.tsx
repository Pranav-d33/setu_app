"use client";

import { useState } from "react";
import { audit, type Parsed, type Step } from "./verifier";
import { api, Button, CheckChips } from "./kit";
import { CopyBlock, CopyText } from "./copy";

type Artifact = { kind: "credential" | "presentation"; token: string; nonce?: string; aud?: string; disclosed?: string[]; verify?: { valid: boolean; checks: { name: string; passed: boolean; detail?: string }[]; at: string } };
type AuditResp = { artifact?: Artifact; documents_hash?: string; evidence_id?: string; can_open_vault?: boolean; custody_asset?: string; error?: string };

const ICON = { pass: "✓", fail: "✗", warn: "!", info: "i" };
const TONE = { pass: "text-emerald-700 bg-emerald-50", fail: "text-red-700 bg-red-100", warn: "text-amber-800 bg-amber-50", info: "text-stone-600 bg-stone-100" };

// Re-checks a credential or presentation in this browser, from Sethu's own documents.
export function AuditPanel({ url, label = "Independent audit" }: { url: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [meta, setMeta] = useState<AuditResp | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    setOpen(true);
    setBusy(true);
    setSteps([]);
    setErr(null);
    const r = await api<AuditResp>(url);
    if (!r.artifact) {
      setErr(r.error ?? "Nothing to audit");
      setBusy(false);
      return;
    }
    setMeta(r);
    const res = await audit(
      {
        token: r.artifact.token,
        expect: r.artifact.kind === "presentation" ? { nonce: r.artifact.nonce, aud: r.artifact.aud } : undefined,
        documentsHash: r.documents_hash,
        vaultContentUrl: r.can_open_vault && r.evidence_id ? `/api/vault/${r.evidence_id}/content` : undefined,
        custodyAsset: r.custody_asset,
      },
      (s) => setSteps((x) => [...x, s]),
    );
    setParsed(res.parsed ?? null);
    setBusy(false);
  }

  const fails = steps.filter((s) => s.status === "fail").length;
  return (
    <div className="rounded-lg border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <span className="text-[13px] font-medium">
          {label}
          {steps.length > 0 && !busy && <span className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-semibold ${fails ? TONE.fail : TONE.pass}`}>{fails ? `${fails} check(s) failed` : `${steps.filter((s) => s.status === "pass").length} checks passed`}</span>}
        </span>
        <div className="flex gap-2">
          {open && (
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Hide
            </Button>
          )}
          <Button loading={busy} onClick={run}>
            {steps.length ? "Re-run" : "Audit in my browser"}
          </Button>
        </div>
      </div>
      {open && (
        <div className="space-y-3 border-t border-line p-3">
          <p className="text-[12px] text-muted">
            Your browser fetches Sethu&apos;s own documents (DID document, signed status lists, schema registry) and checks every signature and hash with WebCrypto. It does not rely on Praman&apos;s verdict.
            {meta?.artifact?.kind === "presentation" ? " You are auditing the presentation you received, so claims withheld from you stay hidden." : " You hold the full credential."}
          </p>
          {err && <p className="text-[13px] text-red-700">{err}</p>}
          <ol className="space-y-1.5">
            {steps.map((s, i) => (
              <StepRow key={s.id + i} s={s} />
            ))}
            {busy && <li className="text-[12px] text-muted">Checking…</li>}
          </ol>
          {parsed && meta?.artifact && <Decoded parsed={parsed} token={meta.artifact.token} />}
          {meta?.artifact?.verify && (
            <details className="rounded-lg bg-stone-50 p-2.5 text-[12px]">
              <summary className="cursor-pointer font-medium">For comparison: Sethu&apos;s own /v1/verify report (checked {new Date(meta.artifact.verify.at).toLocaleTimeString("en-IN")})</summary>
              <div className="mt-2">
                <CheckChips checks={meta.artifact.verify.checks} />
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function StepRow({ s }: { s: Step }) {
  const [more, setMore] = useState(false);
  const curlPath = s.source?.replace(/^https?:\/\/[^/]+/, "");
  return (
    <li className="rounded-lg border border-line">
      <button onClick={() => setMore(!more)} className="flex w-full items-start gap-2.5 px-2.5 py-2 text-left">
        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${TONE[s.status]}`}>{ICON[s.status]}</span>
        <span className="flex-1">
          <span className="block text-[13px] font-medium">{s.title}</span>
          <span className="block text-[12px] text-muted">{s.detail}</span>
        </span>
        {(s.computed || s.raw || s.source) && <span className="text-[11px] text-muted">{more ? "▾" : "▸"} evidence</span>}
      </button>
      {more && (
        <div className="space-y-1.5 border-t border-line bg-stone-50 px-3 py-2">
          {s.computed && <CopyText label="Computed" value={s.computed} />}
          {s.expected && <CopyText label="Expected" value={s.expected} />}
          {s.source && <CopyText label="Source (Sethu)" value={s.source} />}
          {s.source && curlPath && !/^\/v1\/(schemas|assets|issuers)/.test(curlPath) && <CopyText label="Repeat yourself" value={`curl -s ${s.source}`} />}
          {s.source && curlPath && /^\/v1\/(schemas|assets|issuers)/.test(curlPath) && <p className="text-[11px] text-muted">This Sethu endpoint needs a team API key; Praman fetched it with its key and passed the response through unchanged.</p>}
          {s.raw && <CopyBlock title="Raw data" value={s.raw} maxH="max-h-48" />}
        </div>
      )}
    </li>
  );
}

function Decoded({ parsed, token }: { parsed: Parsed; token: string }) {
  const issuerJwt = parsed.issuer.raw;
  const sig = issuerJwt.split(".")[2];
  return (
    <details className="rounded-lg bg-stone-50 p-2.5 text-[12px]" open>
      <summary className="cursor-pointer font-medium">The token you hold, decoded (everything copyable)</summary>
      <div className="mt-2 space-y-3">
        <CopyBlock title={`Full ${parsed.kb ? "presentation (SD-JWT + key binding)" : parsed.format === "sd-jwt" ? "credential (SD-JWT with disclosures)" : "credential (JWT)"}`} value={token} maxH="max-h-32" />
        <CopyText label="Issuer JWT" value={issuerJwt} />
        <CopyText label="Signature (Ed25519, b64url)" value={sig} />
        <CopyText label="Signing input" value={parsed.issuer.signingInput} />
        <CopyBlock title="Header" value={JSON.stringify(parsed.issuer.header, null, 2)} />
        <CopyBlock title="Payload (as signed; hidden claims are only _sd digests)" value={JSON.stringify(parsed.issuer.payload, null, 2)} maxH="max-h-80" />
        {parsed.disclosures.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11.5px] text-muted">Disclosures you received (base64url → [salt, claim, value]; digest = sha256 of the base64url string)</p>
            {parsed.disclosures.map((d) => (
              <div key={d.digest} className="space-y-1 rounded bg-white p-2">
                <p className="text-[12px] font-medium">{d.name}</p>
                <CopyText label="Value" value={JSON.stringify(d.value)} />
                <CopyText label="Disclosure" value={d.raw} />
                <CopyText label="Digest" value={d.digest} />
              </div>
            ))}
          </div>
        )}
        {parsed.kb && (
          <>
            <CopyText label="Key-binding JWT" value={parsed.kb.raw} />
            <CopyText label="KB signature" value={parsed.kb.raw.split(".")[2]} />
            <CopyBlock title="Key-binding payload" value={JSON.stringify(parsed.kb.payload, null, 2)} />
          </>
        )}
      </div>
    </details>
  );
}
