"use client";

import Link from "next/link";
import { Card, CardHeader, Empty, fmtTime, Pill, RoleHeader, ROLE_COLOR, STATUS_LABEL, useMe, usePoll } from "../_ui/kit";
import type { Evidence } from "../_ui/evidence";

type Row = { case_id: string; title: string; status: string; court: string; version: number; issuer_label: string; plaintiff_label?: string; defendant_label?: string; updated_at: string };

export default function AgencyDashboard() {
  const me = useMe();
  const cases = usePoll<{ cases?: Row[] }>("/api/cases", 4000);
  const ev = usePoll<{ evidence?: Evidence[] }>("/api/evidence", 4000);
  const mine = (ev.data?.evidence ?? []).filter((e) => e.issuer === me?.key);
  const corrections = mine.filter((e) => e.status === "correction_ordered");
  const count = (s: string) => mine.filter((e) => e.status === s).length;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <RoleHeader
        role={`Law enforcement · ${me?.label ?? ""}`}
        title="Dashboard"
        sub="Cases you investigate, evidence your agency has signed, and court orders that need action."
        color={ROLE_COLOR.agency}
        right={
          <Link href="/agency/cases/new" className="rounded-lg px-4 py-2 text-[13px] font-medium text-white" style={{ background: ROLE_COLOR.agency }}>
            + Open case
          </Link>
        }
      />
      <div className="grid gap-3 sm:grid-cols-5">
        {[
          ["Signed by you", mine.length],
          ["Awaiting ruling", count("filed")],
          ["Admitted", count("admitted") + count("redaction_ordered")],
          ["Rejected", count("rejected")],
          ["Corrections due", corrections.length],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border border-line bg-white p-4">
            <p className="text-[12px] text-muted">{k}</p>
            <p className="mt-1 text-[24px] font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      {corrections.length > 0 && (
        <Card accent="#b45f06">
          <CardHeader title="Corrections ordered by the court" sub="Re-file these from the evidence register" />
          <ul className="divide-y divide-line">
            {corrections.map((e) => (
              <li key={e.id} className="flex items-center justify-between px-5 py-3 text-[13.5px]">
                <span>
                  <span className="font-mono text-[12px] text-muted">{e.evidence_id}</span> {e.title} · case {e.case_id}
                </span>
                <Link href="/agency/evidence" className="font-medium underline">
                  Re-file →
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader title="Cases" />
        {!cases.data?.cases?.length && <Empty>No cases yet.</Empty>}
        <ul className="divide-y divide-line">
          {cases.data?.cases?.map((c) => (
            <li key={c.case_id}>
              <Link href={`/cases/${c.case_id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-stone-50">
                <div>
                  <p className="font-mono text-[12px] text-muted">
                    {c.case_id} · v{c.version} by {c.issuer_label} · {fmtTime(c.updated_at)}
                  </p>
                  <p className="font-semibold">{c.title}</p>
                  <p className="text-[12.5px] text-muted">
                    {c.plaintiff_label} v {c.defendant_label} · {c.court}
                  </p>
                </div>
                <Pill status={c.status} label={STATUS_LABEL[c.status]} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
