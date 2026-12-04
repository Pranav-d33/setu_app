"use client";

import Link from "next/link";
import { useState } from "react";
import { api, Button, Card, CardHeader, CheckChips, Empty, fmtTime, Pill, RoleHeader, ROLE_COLOR, STATUS_LABEL, useMe, usePoll } from "../_ui/kit";

type Row = {
  case_id: string;
  title: string;
  status: string;
  court: string;
  version: number;
  issuer_label: string;
  plaintiff_label?: string;
  defendant_label?: string;
  winner?: string;
  asset?: string;
  updated_at: string;
};
type PublicView = { version: number; disclosed: string[]; result: { valid: boolean; checks: { name: string; passed: boolean }[]; claims?: Record<string, unknown> } };

export default function CasesPage() {
  const me = useMe();
  const { data } = usePoll<{ cases: Row[] }>("/api/cases", 3000);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <RoleHeader
        role={me ? `Signed in as ${me.label}` : "Public"}
        title="Cases"
        sub="Every case is a chain of signed credentials from the agency that opened it and the courts that heard it. Anyone can check the public record; parties' identities stay hidden."
        color={me ? ROLE_COLOR[me.kind] : ROLE_COLOR.public}
        right={
          me?.kind === "agency" && (
            <Link href="/agency/cases/new" className="rounded-lg px-4 py-2 text-[13px] font-medium text-white" style={{ background: ROLE_COLOR.agency }}>
              + Create case
            </Link>
          )
        }
      />
      <Card>
        <CardHeader title="All cases" sub={me ? "Open a case to see its full credential trail" : "Public view: status, court and judgment only"} />
        {!data ? <Empty>Loading…</Empty> : data.cases.length === 0 ? <Empty>No cases yet.</Empty> : null}
        <ul className="divide-y divide-line">
          {data?.cases.map((c) => (
            <CaseRow key={c.case_id} c={c} signedIn={!!me} />
          ))}
        </ul>
      </Card>
    </main>
  );
}

function CaseRow({ c, signedIn }: { c: Row; signedIn: boolean }) {
  const [view, setView] = useState<PublicView | null>(null);
  const [busy, setBusy] = useState(false);
  const body = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="font-mono text-[12.5px] text-muted">{c.case_id}</p>
        <p className="mt-0.5 text-[16px] font-semibold">{c.title}</p>
        <p className="mt-0.5 text-[12.5px] text-muted">
          {signedIn ? `${c.plaintiff_label} v ${c.defendant_label} · ` : ""}
          {c.court} · v{c.version} signed by {c.issuer_label} · {fmtTime(c.updated_at)}
          {c.asset && ` · disputed: ${c.asset}`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {c.winner && <span className="text-[12.5px] font-medium">for the {c.winner}</span>}
        <Pill status={c.status} label={STATUS_LABEL[c.status]} />
      </div>
    </div>
  );
  if (signedIn)
    return (
      <li>
        <Link href={`/cases/${c.case_id}`} className="block px-5 py-4 hover:bg-stone-50">
          {body}
        </Link>
      </li>
    );
  return (
    <li className="space-y-3 px-5 py-4">
      {body}
      {view ? (
        <div className="rounded-lg border border-line bg-stone-50 p-3 text-[13px]">
          <p className="font-medium">{view.result.valid ? "✓ Verified public record" : "✗ Could not verify"} (case v{view.version})</p>
          <p className="mt-1">
            Judgment:{" "}
            {view.result.claims?.judgment ? (
              <a className="underline" href={`/api/files/${String(view.result.claims.judgment).replace("ipfs://", "")}`} target="_blank">
                {String(view.result.claims.judgment)}
              </a>
            ) : (
              "not yet delivered"
            )}
          </p>
          <p className="mt-1 text-muted">🔒 Plaintiff and defendant hidden by selective disclosure; the court&apos;s signature still covers them.</p>
          <div className="mt-2">
            <CheckChips checks={view.result.checks} />
          </div>
        </div>
      ) : (
        <Button
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const r = await api<{ view: PublicView }>(`/api/cases/${c.case_id}/public`);
            setBusy(false);
            if (r.view) setView(r.view);
          }}
        >
          Verify public record
        </Button>
      )}
    </li>
  );
}
