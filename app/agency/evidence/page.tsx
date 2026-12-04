"use client";

import { EvidenceList, type Evidence } from "@/app/_ui/evidence";
import { Card, CardHeader, Empty, NeedRole, RoleHeader, ROLE_COLOR, useMe, usePoll } from "@/app/_ui/kit";

export default function EvidencePage() {
  const me = useMe();
  const { data, refresh } = usePoll<{ evidence?: Evidence[] }>("/api/evidence", 3000);
  if (!me || (me.kind !== "court" && me.kind !== "agency"))
    return (
      <main className="px-4 py-12">
        <NeedRole me={me} kinds={["court", "agency"]} what="Evidence is reviewed by courts and agencies." />
      </main>
    );
  const groups = new Map<string, Evidence[]>();
  for (const e of data?.evidence ?? []) groups.set(e.case_id, [...(groups.get(e.case_id) ?? []), e]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">
      <RoleHeader
        role={`${me.kind === "court" ? "Court" : "Agency"} · ${me.label}`}
        title="View evidence"
        sub="Verify each item on Sethu with the challenge it was presented under, and re-hash the file against the hash the agency signed."
        color={ROLE_COLOR[me.kind]}
      />
      {!data ? <Empty>Loading…</Empty> : groups.size === 0 ? <Card><Empty>No evidence filed yet.</Empty></Card> : null}
      {[...groups].map(([caseId, items]) => (
        <Card key={caseId}>
          <CardHeader title={`Case ${caseId}`} sub={`${items.length} item(s)`} right={<a className="text-[13px] underline" href={`/cases/${caseId}`}>Open case →</a>} />
          <EvidenceList items={items} me={me} onChange={refresh} />
        </Card>
      ))}
    </main>
  );
}
