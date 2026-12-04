"use client";

import Link from "next/link";
import { Card, CardHeader, Empty, fmtTime, NeedRole, Pill, RoleHeader, ROLE_COLOR, STATUS_LABEL, useMe, usePoll } from "../_ui/kit";

type WCase = { case_id: string; title: string; role: string; other: string; status: string; court: string; version: number; issuer: string; judgment?: string; winner?: string; versions: number; opened_at: string; updated_at: string };
type WEv = { id: string; case_id: string; description: string; anonymous: boolean; status: string; file: { name: string; cid: string }; filed_at: string; presented: { to: string; disclosed: string[] } };

export default function WalletPage() {
  const me = useMe();
  const { data } = usePoll<{ cases?: WCase[]; evidence?: WEv[] }>("/api/wallet", 3000);
  if (me?.kind !== "people")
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
            <li key={c.case_id} className="flash-in px-5 py-4">
              <Link href={`/cases/${c.case_id}`} className="block space-y-1">
                {c.versions === 1 && c.role === "defendant" && (
                  <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">🔔 You have been named as <b>defendant</b> by {c.other}. Notified {fmtTime(c.opened_at)}.</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{c.title}</p>
                  <Pill status={c.status} label={STATUS_LABEL[c.status]} />
                </div>
                <p className="text-[12.5px] text-muted">
                  {c.case_id} · you are the {c.role} · v{c.version} signed by {c.issuer} · {c.court}
                </p>
                {c.winner && (
                  <p className={`text-[14px] font-semibold ${c.winner === c.role ? "text-emerald-700" : "text-red-700"}`}>
                    Judgment {c.winner === c.role ? "in your favour" : "against you"}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Evidence I filed" />
        {!data?.evidence?.length && <Empty>None.</Empty>}
        <ul className="divide-y divide-line">
          {data?.evidence?.map((e) => (
            <li key={e.id} className="px-5 py-3.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{e.description}</p>
                <Pill status={e.status} />
              </div>
              <p className="text-[12.5px] text-muted">
                Case {e.case_id} · {e.file.name} · {fmtTime(e.filed_at)} · {e.anonymous ? "🔒 your identity was withheld from the court" : "filed under your name"}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
