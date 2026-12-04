"use client";

import Link from "next/link";
import { Card, CardHeader, Empty, NeedRole, Pill, RoleHeader, ROLE_COLOR, STATUS_LABEL, useMe, usePoll } from "@/app/_ui/kit";

type Row = { case_id: string; title: string; status: string; court: string; version: number; plaintiff_label?: string; defendant_label?: string };

export default function JudgePage() {
  const me = useMe();
  const { data } = usePoll<{ cases: Row[] }>("/api/cases", 3000);
  if (me?.kind !== "court")
    return (
      <main className="px-4 py-12">
        <NeedRole me={me} kinds={["court"]} what="Only a court gives judgment." />
      </main>
    );
  const court = me.key === "highCourt" ? "High Court" : "Local Court";
  const mine = (data?.cases ?? []).filter((c) => c.court === court);
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
      <RoleHeader role={`Court · ${me.label}`} title="Give judgment" sub="Cases before this court. Open one to rule on evidence, refer it, or deliver judgment." color={ROLE_COLOR.court} />
      <Card>
        <CardHeader title={`Before the ${court}`} />
        {mine.length === 0 && <Empty>No cases before this court.</Empty>}
        <ul className="divide-y divide-line">
          {mine.map((c) => (
            <li key={c.case_id}>
              <Link href={`/cases/${c.case_id}`} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-stone-50">
                <div>
                  <p className="font-mono text-[12.5px] text-muted">{c.case_id} · v{c.version}</p>
                  <p className="font-semibold">{c.title}</p>
                  <p className="text-[12.5px] text-muted">
                    {c.plaintiff_label} v {c.defendant_label}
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
