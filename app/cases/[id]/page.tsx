"use client";

import { useParams } from "next/navigation";
import { Suspense, useState } from "react";
import { EvidenceList, type Evidence } from "../../_ui/evidence";
import { api, Button, Card, CardHeader, CheckChips, Field, fmtTime, inputCls, NeedRole, Pill, RoleHeader, ROLE_COLOR, STATUS_LABEL, Toast, upload, useAction, useMe, usePoll } from "../../_ui/kit";

type Version = {
  version: number;
  claims: Record<string, unknown>;
  issuer: string;
  issuer_label: string;
  issued_at: string;
  note: string;
  revoked: boolean;
  copies: { holder: string; credential_id: string }[];
  verify?: { valid: boolean; checks: { name: string; passed: boolean; detail?: string }[]; at: string };
};
type Detail = {
  case_id: string;
  title: string;
  agency: string;
  agency_label: string;
  plaintiff_label: string;
  defendant_label: string;
  asset?: { asset_id: string; name: string };
  versions: Version[];
  custody: { owner: string; label: string; at?: number; hash: string; status: string }[];
};

const KIND_OF: Record<string, "agency" | "court"> = { localPolice: "agency", cbi: "agency", localCourt: "court", highCourt: "court" };

export default function CasePage() {
  return (
    <Suspense fallback={<main className="p-8 text-muted">Loading…</main>}>
      <CaseView />
    </Suspense>
  );
}

function CaseView() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const { data, refresh } = usePoll<{ case?: Detail; error?: string }>(`/api/cases/${id}`, 3000);
  const ev = usePoll<{ evidence?: Evidence[] }>(`/api/evidence?case=${id}`, 3000);
  const { busy, toast, setToast, run } = useAction();

  if (me === null) return <main className="px-4 py-12"><NeedRole me={me} kinds={["people", "agency", "court"]} what="Log in to see the full case file. The public record is on the Cases page." /></main>;
  if (!data) return <main className="p-8 text-muted">Loading…</main>;
  if (!data.case) return <main className="p-8 text-red-700">{data.error}</main>;
  const c = data.case;
  const cur = c.versions[c.versions.length - 1];
  const hearing = cur.claims.court === "High Court" ? "highCourt" : "localCourt";
  const judged = cur.claims.status === "judged";
  const issuers = Array.from(new Map(c.versions.map((v) => [v.issuer, v])).values());
  const refreshAll = () => {
    refresh();
    ev.refresh();
  };

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <RoleHeader
        role={`Case ${c.case_id}`}
        title={c.title}
        sub={`${c.plaintiff_label} (plaintiff) v ${c.defendant_label} (defendant) · opened by ${c.agency_label} · now at the ${cur.claims.court}`}
        color={ROLE_COLOR.court}
        right={<Pill status={String(cur.claims.status)} label={STATUS_LABEL[String(cur.claims.status)]} />}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Credential trail"
              sub="Each version is signed by whoever acted on the case; the previous one is revoked, so only the newest verifies"
              right={
                <Button loading={busy === "verify"} onClick={() => run("verify", () => api(`/api/cases/${id}`, { action: "verify" }), "Every version checked on Sethu.").then(refresh)}>
                  Verify all on Sethu
                </Button>
              }
            />
            <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3 text-[12.5px]">
              <span className="text-muted">Issuers on this case:</span>
              {issuers.map((v) => (
                <span key={v.issuer} className="rounded-full px-2.5 py-0.5 font-medium text-white" style={{ background: ROLE_COLOR[KIND_OF[v.issuer]] }}>
                  {v.issuer_label} {v.verify && (v.verify.checks.find((x) => x.name === "issuer_approved")?.passed ? "✓ approved" : "")}
                </span>
              ))}
              {ev.data?.evidence?.length ? <span className="text-muted">+ evidence signed by {Array.from(new Set(ev.data.evidence.map((e) => (e.issuer === "cbi" ? "CBI" : "Local Police")))).join(", ")}</span> : null}
            </div>
            <ol className="relative space-y-0 px-5 py-4">
              {[...c.versions].reverse().map((v) => (
                <li key={v.version} className="relative border-l-2 border-line pb-5 pl-5 last:pb-0" style={{ borderColor: v.revoked ? undefined : ROLE_COLOR[KIND_OF[v.issuer]] }}>
                  <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white" style={{ background: v.revoked ? "#c9c5bd" : ROLE_COLOR[KIND_OF[v.issuer]] }} />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[12px] text-muted">v{v.version}</span>
                    <span className="font-semibold">{v.note}</span>
                    {v.revoked ? <Pill status="revoked" label="superseded · revoked" /> : <Pill status="valid" label="current" />}
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-muted">
                    Signed by <b style={{ color: ROLE_COLOR[KIND_OF[v.issuer]] }}>{v.issuer_label}</b> · {fmtTime(v.issued_at)} · status {STATUS_LABEL[String(v.claims.status)]} · {(v.claims.evidence as string[])?.length ?? 0} evidence item(s)
                    {Boolean(v.claims.is_with_higher_court) && " · with higher court"}
                  </p>
                  {v.verify && (
                    <div className="mt-1.5">
                      <CheckChips checks={v.verify.checks} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <CardHeader title="Evidence" sub={me?.kind === "people" ? "Courts and agencies review evidence; parties see their own filings in their wallet" : "As presented to the court. Anonymous filers are never revealed, even to the court."} />
            {me && me.kind !== "people" ? <EvidenceList items={ev.data?.evidence ?? []} me={me} hearing={hearing} closed={judged} onChange={refreshAll} /> : <p className="px-5 py-6 text-center text-[13px] text-muted">{(cur.claims.evidence as string[])?.length ?? 0} item(s) on the current Case credential.</p>}
          </Card>
        </div>

        <div className="space-y-6">
          {me?.kind === "court" && !judged && (
            <CourtPanel caseId={c.case_id} meKey={me.key} hearing={hearing} plaintiff={c.plaintiff_label} defendant={c.defendant_label} run={run} busy={busy} refresh={refreshAll} />
          )}
          {judged && (
            <Card accent={ROLE_COLOR.court}>
              <CardHeader title="Judgment" />
              <div className="space-y-2 p-5 text-[14px]">
                <p>
                  In favour of the <b>{String(cur.claims.winner)}</b> ({cur.claims.winner === "plaintiff" ? c.plaintiff_label : c.defendant_label}).
                </p>
                <a className="break-all text-[12.5px] underline" href={`/api/files/${String(cur.claims.judgment).replace("ipfs://", "")}`} target="_blank">
                  {String(cur.claims.judgment)}
                </a>
                <p className="text-[12.5px] text-muted">Signed by the {cur.issuer_label}.</p>
              </div>
            </Card>
          )}
          {c.asset && (
            <Card>
              <CardHeader title={`${c.asset.name}: custody on chain`} sub="Sethu assets API. Each move is a signed chain event." />
              <ol className="space-y-2.5 p-5 text-[13px]">
                {c.custody.length === 0 && <li className="text-muted">History unavailable.</li>}
                {c.custody.map((h, i) => (
                  <li key={h.hash + i} className="flex items-start gap-2.5">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: i === c.custody.length - 1 ? ROLE_COLOR.public : "#c9c5bd" }} />
                    <div>
                      <p className={i === c.custody.length - 1 ? "font-semibold" : ""}>
                        {i === 0 ? "Registered with " : "→ "}
                        {h.label}
                        {i === c.custody.length - 1 && " (current holder)"}
                      </p>
                      <p className="break-all font-mono text-[10.5px] text-muted">
                        {h.hash.slice(0, 22)}… · {h.status}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </div>
    </main>
  );
}

function CourtPanel({ caseId, meKey, hearing, plaintiff, defendant, run, busy, refresh }: { caseId: string; meKey: string; hearing: string; plaintiff: string; defendant: string; run: ReturnType<typeof useAction>["run"]; busy: string | null; refresh: () => void }) {
  const [winner, setWinner] = useState<"plaintiff" | "defendant">("defendant");
  const [file, setFile] = useState<File | null>(null);
  if (meKey !== hearing)
    return (
      <Card>
        <div className="p-5 text-[13px] text-muted">This case is being heard by the {hearing === "highCourt" ? "High Court" : "Local Court"}. Only that court can act on it now.</div>
      </Card>
    );
  const status = (s: string, ok: string) => run(s, () => api(`/api/cases/${caseId}`, { action: "status", status: s }), ok).then(refresh);
  return (
    <Card accent={ROLE_COLOR.court}>
      <CardHeader title="Court actions" sub="Each action issues a new Case credential signed by this court" />
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {meKey === "localCourt" && (
            <Button variant="primary" color={ROLE_COLOR.court} loading={busy === "to_high_court"} onClick={() => status("to_high_court", "Referred. The High Court now hears the case; custody moved on chain.")}>
              Refer to High Court
            </Button>
          )}
          <Button loading={busy === "referred_mediation"} onClick={() => status("referred_mediation", "Referred to mediation.")}>
            Refer to mediation
          </Button>
          <Button loading={busy === "pending"} onClick={() => status("pending", "Adjourned.")}>
            Adjourn
          </Button>
          <Button loading={busy === "ongoing"} onClick={() => status("ongoing", "Hearing resumed.")}>
            Resume
          </Button>
        </div>
        <form
          className="space-y-3 border-t border-line pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return;
            const form = new FormData();
            form.set("winner", winner);
            form.set("file", file);
            run("judge", () => upload(`/api/cases/${caseId}/judgment`, form), "Judgment delivered and signed.").then(refresh);
          }}
        >
          <p className="font-medium">Give judgment</p>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            {(["plaintiff", "defendant"] as const).map((w) => (
              <label key={w} className={`flex cursor-pointer flex-col rounded-lg border p-2.5 ${winner === w ? "border-ink" : "border-line"}`}>
                <span className="flex items-center gap-2">
                  <input type="radio" name="winner" checked={winner === w} onChange={() => setWinner(w)} />
                  For the {w}
                </span>
                <span className="pl-5 text-muted">{w === "plaintiff" ? plaintiff : defendant}</span>
              </label>
            ))}
          </div>
          <Field label="Judgment document">
            <input type="file" className={`${inputCls} text-[12px]`} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Button variant="primary" color={ROLE_COLOR.court} className="w-full" disabled={!file} loading={busy === "judge"}>
            Sign & deliver judgment
          </Button>
        </form>
      </div>
    </Card>
  );
}
