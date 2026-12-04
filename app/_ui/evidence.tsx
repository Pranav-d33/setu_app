"use client";

import { useState } from "react";
import { api, Button, CheckChips, fmtTime, Me, Pill, useAction } from "./kit";

export type Evidence = {
  id: string;
  case_id: string;
  description: string;
  issuer: string;
  anonymous: boolean;
  filedby?: string;
  filedby_label?: string;
  file: { name: string; cid: string; uri: string; sha256: string; size: number; mock: boolean };
  credential_id: string;
  presented: { to: string; nonce: string; audience: string; disclosed: string[] };
  verify?: { valid: boolean; checks: { name: string; passed: boolean; detail?: string }[]; claims?: Record<string, unknown>; at: string };
  rehash?: { match: boolean; at: string; got: string };
  status: "admissible" | "inadmissible";
  ruled_by?: string;
  filed_at: string;
};

const NAMES: Record<string, string> = { localPolice: "Local Police", cbi: "CBI", localCourt: "Local Court", highCourt: "High Court" };

export function EvidenceList({ items, me, hearing, closed, onChange }: { items: Evidence[]; me: Me; hearing?: string; closed?: boolean; onChange: () => void }) {
  const { busy, run } = useAction();
  const [replays, setReplays] = useState<Record<string, { court: string; valid: boolean; checks: { name: string; passed: boolean }[] }>>({});
  if (items.length === 0) return <p className="px-5 py-6 text-center text-[13px] text-muted">No evidence filed yet.</p>;
  const act = (id: string, action: string) => run(`${id}-${action}`, () => api(`/api/evidence/${id}`, { action })).then(onChange);

  return (
    <ul className="divide-y divide-line">
      {items.map((e) => {
        const canRule = !closed && me?.kind === "court" && e.status === "admissible" && (!hearing || hearing === me.key);
        const shownFiler = e.anonymous ? "Withheld (selective disclosure)" : e.filedby_label;
        return (
          <li key={e.id} className={`space-y-2.5 px-5 py-4 ${e.status === "inadmissible" ? "bg-red-50/40" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={`font-semibold ${e.status === "inadmissible" ? "text-red-900 line-through decoration-red-300" : ""}`}>{e.description}</p>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  Case {e.case_id} · signed by <b className="text-ink">{NAMES[e.issuer] ?? e.issuer}</b> · filed by{" "}
                  <span className={e.anonymous ? "rounded bg-stone-800 px-1.5 py-0.5 text-white" : "text-ink"}>{e.anonymous ? "🔒 hidden" : shownFiler}</span> · {fmtTime(e.filed_at)}
                </p>
              </div>
              <Pill status={e.status} />
            </div>

            <div className="grid gap-2 text-[12.5px] sm:grid-cols-2">
              <div className="rounded-lg bg-stone-50 p-2.5">
                <p className="text-muted">Document</p>
                <a className="font-medium underline" href={`/api/files/${e.file.cid}`} target="_blank">
                  {e.file.name}
                </a>
                <p className="break-all font-mono text-[11px] text-muted">
                  {e.file.uri}
                  {e.file.mock && " (mock IPFS)"}
                </p>
              </div>
              <div className="rounded-lg bg-stone-50 p-2.5">
                <p className="text-muted">Integrity</p>
                {e.rehash ? (
                  e.rehash.match ? (
                    <p className="font-medium text-emerald-700">✓ File matches the hash the agency signed</p>
                  ) : (
                    <p className="font-semibold text-red-700">✗ File was altered after filing</p>
                  )
                ) : (
                  <p className="text-muted">Not checked yet</p>
                )}
                <p className="break-all font-mono text-[11px] text-muted">{e.file.sha256.slice(0, 34)}…</p>
              </div>
            </div>

            {e.verify && (
              <div className="space-y-1.5">
                <p className={`text-[13px] font-medium ${e.verify.valid ? "text-emerald-800" : "text-red-800"}`}>
                  {e.verify.valid ? "✓ Genuine and admissible on Sethu" : e.verify.checks.find((c) => c.name === "revocation_status" && !c.passed) ? "✗ Revoked: ruled inadmissible" : "✗ Failed verification"} · checked {fmtTime(e.verify.at)}
                </p>
                <CheckChips checks={e.verify.checks} />
                <p className="text-[11.5px] text-muted">
                  Presented to {NAMES[e.presented.to]} revealing: {e.presented.disclosed.join(", ")}
                  {e.anonymous && " · the filer's DID was never sent"}
                </p>
              </div>
            )}

            {replays[e.id] && (
              <div className={`rounded-lg border-l-4 p-2.5 text-[13px] ${replays[e.id].valid ? "border-red-600 bg-red-50" : "border-emerald-600 bg-emerald-50 text-emerald-900"}`}>
                Replayed at the {replays[e.id].court}: {replays[e.id].valid ? "accepted (unexpected)" : "rejected. The proof was bound to the court it was filed with."}
                <div className="mt-1.5">
                  <CheckChips checks={replays[e.id].checks} />
                </div>
              </div>
            )}

            {me && (me.kind === "court" || me.kind === "agency") && (
              <div className="flex flex-wrap gap-2">
                <Button loading={busy === `${e.id}-verify`} onClick={() => act(e.id, "verify")}>
                  Verify on Sethu + re-hash file
                </Button>
                {canRule && (
                  <Button variant="danger" loading={busy === `${e.id}-inadmissible`} onClick={() => act(e.id, "inadmissible")}>
                    Rule inadmissible (revoke)
                  </Button>
                )}
                {e.verify?.valid && (
                  <Button variant="ghost" loading={busy === `${e.id}-replay`} onClick={() =>
                      run(`${e.id}-replay`, () => api<{ replay: { court: string; valid: boolean; checks: { name: string; passed: boolean }[] } }>(`/api/evidence/${e.id}`, { action: "replay" })).then((r) => r.replay && setReplays((m) => ({ ...m, [e.id]: r.replay })))
                    }>
                    Attack: replay at the other court
                  </Button>
                )}
                {e.file.mock && e.rehash?.match !== false && (
                  <Button variant="ghost" loading={busy === `${e.id}-tamper`} onClick={() => act(e.id, "tamper")}>
                    Demo: alter the stored file
                  </Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
