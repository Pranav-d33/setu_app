"use client";

import Link from "next/link";
import { AuditPanel } from "@/app/_ui/audit";
import { EvidenceList, type Evidence } from "@/app/_ui/evidence";
import { Card, CardHeader, Empty, fmtTime, NeedRole, Pill, RoleHeader, ROLE_COLOR, STATUS_LABEL, useMe, usePoll } from "@/app/_ui/kit";

type WCase = { case_id: string; title: string; role: string; other: string; status: string; court: string; version: number; issuer: string; judgment?: string; winner?: string; versions: number; opened_at: string; updated_at: string };

export default function WalletPage() {
  const me = useMe();
  const { data, refresh } = usePoll<{ cases?: WCase[]; evidence?: Evidence[] }>("/api/wallet", 4000);
  if (!me || me.kind !== "people")
    return (
      <main className="px-4 py-12">
        <NeedRole me={me} kinds={["people"]} what="Your wallet holds the case and evidence credentials issued to you." />
      </main>
    );

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
      <RoleHeader role={`People · ${me.label}`} title="My wallet" sub={`Credentials issued to ${me.did}`} color={ROLE_COLOR.people} />
      <Card>
        <CardHeader title="My cases" sub="You get a new signed copy every time the case changes" />
        {!data?.cases?.length && <Empty>You are not a party to any case.</Empty>}
        <ul className="divide-y divide-line">
          {data?.cases?.map((c) => (
            <li key={c.case_id} className="flash-in space-y-3 px-5 py-4">
              <Link href={`/cases/${c.case_id}`} className="block space-y-1">
                {c.versions === 1 && c.role === "defendant" && (
                  <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
                    🔔 You have been named as <b>defendant</b> by {c.other}. Notified {fmtTime(c.opened_at)}.
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{c.title}</p>
                  <Pill status={c.status} label={STATUS_LABEL[c.status]} />
                </div>
                <p className="text-[12.5px] text-muted">
                  {c.case_id} · you are the {c.role} · v{c.version} signed by {c.issuer} · {c.court}
                </p>
                {c.winner && <p className={`text-[14px] font-semibold ${c.winner === c.role ? "text-emerald-700" : "text-red-700"}`}>Judgment {c.winner === c.role ? "in your favour" : "against you"}</p>}
              </Link>
              <AuditPanel url={`/api/audit?kind=case&id=${c.case_id}`} label={`Audit my copy of v${c.version} (signed by ${c.issuer})`} />
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Evidence I filed" sub="You hold these credentials in full. Audit them, and see what each audience is allowed to receive." />
        <EvidenceList items={data?.evidence ?? []} me={me} onChange={refresh} />
      </Card>
    </main>
  );
}
