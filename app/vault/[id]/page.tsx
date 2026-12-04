"use client";

import { useParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Card, CardHeader, fmtTime, NeedRole, RoleHeader, ROLE_COLOR, useMe, usePoll } from "../../_ui/kit";
import { sha256 } from "../../_ui/verifier";
import { CopyText } from "../../_ui/copy";

type Rec = {
  evidence_id: string;
  case_id: string;
  type: string;
  title: string;
  file: { name: string; mime: string; size: number; sha256: string; cid: string; ipfs: boolean };
  captured_at: string;
  captured_by: string;
  metadata: Record<string, string>;
  metadata_hash: string;
  canonical_metadata: string;
  metadata_hash_check: boolean;
  section63?: { part_a: string; part_b: string; hash_algorithm: string; hash: string; text_hash: string };
  custody: { seq: number; at: string; action: string; by: string; note: string; prev: string; hash: string }[];
  custody_check: { seq: number; ok: boolean }[];
  storage: string;
};

export default function VaultPage() {
  return (
    <Suspense fallback={<main className="p-8 text-muted">Loading…</main>}>
      <Vault />
    </Suspense>
  );
}

const hex = (b: Uint8Array) => "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

function Vault() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const { data } = usePoll<{ record?: Rec; error?: string }>(`/api/vault/${id}`, 5000);
  const [fileCheck, setFileCheck] = useState<string | null>(null);
  const [metaCheck, setMetaCheck] = useState<string | null>(null);
  if (me === null) return <main className="px-4 py-12"><NeedRole me={me} kinds={["court", "agency"]} what="The vault is open to courts, agencies and the filer." /></main>;
  if (!data) return <main className="p-8 text-muted">Loading…</main>;
  if (!data.record) return <main className="p-8 text-red-700">{data.error}</main>;
  const r = data.record;
  const chainOk = r.custody_check.every((c) => c.ok);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">
      <RoleHeader role={`Evidence vault · ${r.storage}`} title={`${r.evidence_id}: ${r.title}`} sub={`Case ${r.case_id} · captured ${fmtTime(r.captured_at)} by ${r.captured_by}. Mock of a government evidence store (modelled on e-Sakshya): content, a type-specific metadata record, a s.63 certificate and a hash-chained custody log.`} color={ROLE_COLOR.sethu} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Content" sub={`${r.file.name} · ${r.file.mime} · ${r.file.size} bytes`} />
          <div className="space-y-2 p-5 text-[13px]">
            <CopyText label="SHA-256" value={r.file.sha256} />
            <CopyText label={r.file.ipfs ? "IPFS CID" : "Store ID"} value={r.file.cid} />
            <div className="flex gap-2">
              <a className="rounded-lg border border-line px-3 py-1.5 text-[13px]" href={`/api/vault/${r.evidence_id}/content`} target="_blank">
                Open file
              </a>
              <button
                className="rounded-lg border border-line px-3 py-1.5 text-[13px]"
                onClick={async () => {
                  const b = new Uint8Array(await (await fetch(`/api/vault/${r.evidence_id}/content`)).arrayBuffer());
                  setFileCheck(hex(await sha256(b)));
                }}
              >
                Re-hash in my browser
              </button>
            </div>
            {fileCheck && (
              <div className={fileCheck === r.file.sha256 ? "text-emerald-700" : "text-red-700"}>
                <p className="text-[12.5px] font-medium">{fileCheck === r.file.sha256 ? "✓ Matches the hash signed into the credential" : "✗ ALTERED since filing"}</p>
                <CopyText label="Computed here" value={fileCheck} />
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Metadata record" sub="Canonical JSON (sorted keys). Its hash is the metadata_hash signed into the credential." />
          <div className="space-y-2 p-5 text-[13px]">
            <dl className="space-y-1">
              {Object.entries(r.metadata).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line py-0.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <CopyText label="metadata_hash" value={r.metadata_hash} />
            <CopyText label="Canonical JSON" value={r.canonical_metadata} />
            <button className="rounded-lg border border-line px-3 py-1.5 text-[13px]" onClick={async () => setMetaCheck(hex(await sha256(r.canonical_metadata)))}>
              Re-hash in my browser
            </button>
            {metaCheck && (
              <div className={metaCheck === r.metadata_hash ? "text-emerald-700" : "text-red-700"}>
                <p className="text-[12.5px] font-medium">{metaCheck === r.metadata_hash ? "✓ Matches" : "✗ Mismatch"}</p>
                <CopyText label="Computed here" value={metaCheck} />
              </div>
            )}
          </div>
        </Card>
      </div>

      {r.section63 && (
        <Card>
          <CardHeader title="Certificate under s.63(4), Bharatiya Sakshya Adhiniyam 2023" sub="Required for electronic records. States the record's hash." />
          <div className="grid gap-2 p-5 text-[13px] sm:grid-cols-2">
            <p>
              <span className="text-muted">Part A (party): </span>
              {r.section63.part_a}
            </p>
            <p>
              <span className="text-muted">Part B (expert): </span>
              {r.section63.part_b}
            </p>
            <div className="sm:col-span-2">
              <CopyText label={`${r.section63.hash_algorithm} of record`} value={r.section63.hash} />
            </div>
            <div className="sm:col-span-2">
              <CopyText label="Certificate hash" value={r.section63.text_hash} />
            </div>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Custody log (hash-chained)" sub="Each entry hashes the previous one; editing any entry breaks every hash after it" right={<span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${chainOk ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>{chainOk ? "✓ chain intact" : "✗ chain broken"}</span>} />
        <ol className="divide-y divide-line">
          {r.custody.map((c, i) => (
            <li key={c.seq} className="grid grid-cols-[28px_1fr] gap-3 px-5 py-3 text-[13px]">
              <span className={`font-mono ${r.custody_check[i]?.ok ? "text-emerald-700" : "text-red-700"}`}>{c.seq}</span>
              <div>
                <p>
                  <b>{c.action}</b> · {c.by} · {fmtTime(c.at)}
                </p>
                <p className="text-muted">{c.note}</p>
                <div className="mt-1 space-y-0.5">
                  <CopyText label="prev" value={c.prev} />
                  <CopyText label="hash" value={c.hash} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </main>
  );
}
