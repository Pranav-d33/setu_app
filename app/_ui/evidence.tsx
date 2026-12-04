"use client";

import { useState } from "react";
import { AuditPanel } from "./audit";
import { EvidenceForm } from "./evidence-form";
import { api, Button, CheckChips, CLAIM_LABELS, fmtTime, Me, Pill, ROLE_COLOR, useAction } from "./kit";

type Decision = { claim: string; shown: boolean; reason: string };
export type Evidence = {
  id: string;
  evidence_id: string;
  case_id: string;
  type: string;
  type_label: string;
  title: string;
  version: number;
  supersedes?: string;
  issuer: string;
  issuer_label: string;
  status: string;
  rulings: { ruling_id: string; decision: string; court_label: string; at: string }[];
  minor?: boolean;
  anonymous: boolean;
  credential_id: string;
  custody_asset?: string;
  filed_at: string;
  audience: string;
  artifact: null | { kind: "credential" | "presentation"; disclosed?: string[]; verify?: { valid: boolean; checks: { name: string; passed: boolean }[]; at: string } };
  claims_seen?: Record<string, unknown>;
  policy: { audience: string; decisions: Decision[] }[];
};

const STATUS_LABEL: Record<string, string> = { filed: "Filed", admitted: "Admitted", rejected: "Rejected", redaction_ordered: "Redaction ordered", correction_ordered: "Correction ordered", superseded: "Superseded" };
const PILL_STATUS: Record<string, string> = { filed: "pending", admitted: "admitted", rejected: "inadmissible", redaction_ordered: "suspended", correction_ordered: "held", superseded: "revoked" };
const AUD_LABEL: Record<string, string> = { court: "Court", opposing_party: "Opposing party", public: "Public", issuer: "Issuer (you signed it)", holder: "Holder (your credential)" };
const HIDE = new Set(["id", "_sd", "case_id"]);

export function EvidenceList({ items, me, onChange }: { items: Evidence[]; me: Me; onChange: () => void }) {
  if (items.length === 0) return <p className="px-5 py-6 text-center text-[13px] text-muted">No evidence filed yet.</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((e) => (
        <EvidenceCard key={e.id} e={e} me={me} onChange={onChange} />
      ))}
    </ul>
  );
}

function EvidenceCard({ e, me, onChange }: { e: Evidence; me: Me; onChange: () => void }) {
  const { busy, run } = useAction();
  const [replay, setReplay] = useState<{ court: string; valid: boolean; checks: { name: string; passed: boolean }[] } | null>(null);
  const [tab, setTab] = useState<"seen" | "policy" | "audit">("seen");
  const [refiling, setRefiling] = useState(false);
  const dead = e.status === "rejected" || e.status === "superseded";
  const act = (action: string) => run(`${e.id}-${action}`, () => api(`/api/evidence/${e.id}`, { action })).then(onChange);
  const seen = Object.entries(e.claims_seen ?? {}).filter(([k]) => !HIDE.has(k));

  return (
    <li className={`space-y-3 px-5 py-4 ${dead ? "bg-stone-50" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[12px] text-muted">
            {e.evidence_id} · v{e.version} · {e.type_label}
          </p>
          <p className={`mt-0.5 text-[16px] font-semibold ${dead ? "text-muted line-through decoration-stone-400" : ""}`}>{e.title}</p>
          <p className="mt-0.5 text-[12.5px] text-muted">
            Signed by <b style={{ color: ROLE_COLOR.agency }}>{e.issuer_label}</b> · filed {fmtTime(e.filed_at)} · you see the <b className="text-ink">{AUD_LABEL[e.audience] ?? e.audience}</b> view
            {e.minor && <span className="ml-1.5 rounded bg-violet-100 px-1.5 py-0.5 font-medium text-violet-800">minor involved</span>}
            {e.anonymous && <span className="ml-1.5 rounded bg-stone-800 px-1.5 py-0.5 font-medium text-white">anonymous filer</span>}
          </p>
        </div>
        <Pill status={PILL_STATUS[e.status] ?? "pending"} label={STATUS_LABEL[e.status]} />
      </div>

      {e.rulings.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[12px]">
          {e.rulings.map((r) => (
            <span key={r.ruling_id + r.at} className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-900 ring-1 ring-rose-200">
              {r.ruling_id}: {r.decision.replace("_", " ")} by {r.court_label}
            </span>
          ))}
        </div>
      )}
      {e.status === "correction_ordered" && me?.kind === "agency" && me.key === e.issuer && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
          The court ordered a correction. Re-file a corrected version; it supersedes v{e.version} and revokes it.
          {!refiling && (
            <Button className="ml-2" onClick={() => setRefiling(true)}>
              Re-file corrected version
            </Button>
          )}
          {refiling && (
            <div className="mt-3 rounded-lg bg-white">
              <EvidenceForm
                mode="refile"
                color={ROLE_COLOR.agency}
                refileId={e.id}
                fixedType={e.type}
                defaults={{ title: e.title }}
                onDone={() => {
                  setRefiling(false);
                  onChange();
                }}
              />
            </div>
          )}
        </div>
      )}

      <div className="flex gap-1 border-b border-line text-[12.5px]">
        {(["seen", "policy", "audit"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-1.5 font-medium ${tab === t ? "border-ink text-ink" : "border-transparent text-muted"}`}>
            {t === "seen" ? "What you received" : t === "policy" ? "Disclosure policy" : "Audit on Sethu"}
          </button>
        ))}
      </div>

      {tab === "seen" && (
        <div className="space-y-2">
          {seen.length ? (
            <dl className="grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
              {seen.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line py-1">
                  <dt className="text-muted">{CLAIM_LABELS[k] ?? k}</dt>
                  <dd className="max-w-[60%] break-all text-right font-medium">{typeof v === "string" && v.startsWith("0x") ? v.slice(0, 18) + "…" : String(v)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-[13px] text-muted">{e.artifact ? "Ask Sethu to verify to read the presented claims." : "Nothing presented to you."}</p>
          )}
          {e.artifact?.kind === "presentation" && (
            <p className="text-[12px] text-muted">
              Disclosed to you: {e.artifact.disclosed?.length ? e.artifact.disclosed.map((d) => CLAIM_LABELS[d] ?? d).join(", ") : "no optional claims"}. Everything else stays as salted digests.
            </p>
          )}
          {e.artifact?.verify && <CheckChips checks={e.artifact.verify.checks} />}
          {replay && (
            <div className={`rounded-lg border-l-4 p-2.5 text-[13px] ${replay.valid ? "border-red-600 bg-red-50" : "border-emerald-600 bg-emerald-50 text-emerald-900"}`}>
              Replayed at the {replay.court}: {replay.valid ? "accepted (unexpected)" : "rejected. The proof is bound to the court it was presented to."}
              <div className="mt-1.5">
                <CheckChips checks={replay.checks} />
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "policy" && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-3 font-normal">Claim</th>
                {e.policy.map((p) => (
                  <th key={p.audience} className="py-1 pr-3 font-normal">
                    {AUD_LABEL[p.audience]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {e.policy[0]?.decisions.map((d, i) => (
                <tr key={d.claim} className="border-t border-line align-top">
                  <td className="py-1.5 pr-3 font-medium">{CLAIM_LABELS[d.claim] ?? d.claim}</td>
                  {e.policy.map((p) => {
                    const x = p.decisions[i];
                    return (
                      <td key={p.audience} className="py-1.5 pr-3">
                        <span className={x.shown ? "text-emerald-700" : "text-stone-500"}>{x.shown ? "● shown" : "🔒 hidden"}</span>
                        <span className="block text-[11px] text-muted">{x.reason}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11.5px] text-muted">Always visible to every audience: evidence ID, case, type, title, capture time, content hash, metadata hash, s.63 certificate hash and version.</p>
        </div>
      )}

      {tab === "audit" && <AuditPanel url={`/api/audit?kind=evidence&id=${e.id}`} label={`Audit ${e.evidence_id} (${AUD_LABEL[e.audience] ?? e.audience} view)`} />}

      <div className="flex flex-wrap gap-2">
        {me && (
          <Button loading={busy === `${e.id}-verify`} onClick={() => act("verify")}>
            Ask Sethu to verify
          </Button>
        )}
        {me && me.kind !== "people" && (
          <a className="inline-flex items-center rounded-lg border border-line bg-white px-3.5 py-2 text-[13px] font-medium hover:bg-stone-50" href={`/vault/${e.evidence_id}`}>
            Open vault record
          </a>
        )}
        {me?.kind === "court" && e.artifact?.kind === "presentation" && !dead && (
          <Button
            variant="ghost"
            loading={busy === `${e.id}-replay`}
            onClick={() => run(`${e.id}-replay`, () => api<{ replay: { court: string; valid: boolean; checks: { name: string; passed: boolean }[] } }>(`/api/evidence/${e.id}`, { action: "replay" })).then((r) => r.replay && setReplay(r.replay))}
          >
            Attack: replay at the other court
          </Button>
        )}
        {me && me.kind !== "people" && !dead && (
          <Button variant="ghost" loading={busy === `${e.id}-tamper`} onClick={() => act("tamper")}>
            Demo: alter the vault copy
          </Button>
        )}
      </div>
    </li>
  );
}
