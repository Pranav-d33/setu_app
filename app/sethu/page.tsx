"use client";

import { useState } from "react";
import { api, Button, Card, CardHeader, CheckChips, Empty, fmtTime, RoleHeader, ROLE_COLOR, Toast, useAction, usePoll } from "../_ui/kit";
import { CopyButton } from "../_ui/copy";

type Ev = { id: string; at: string; actor: string; type: string; summary: string; ok?: boolean; checks?: { name: string; passed: boolean; detail?: string }[] };
type View = {
  mode: "live" | "mock";
  ipfs: "live" | "mock";
  down: boolean;
  identities: { key: string; label: string; kind: "agency" | "court" | "people"; did: string }[];
  registry: { issuer: string; schema_id: string; schema: string; approval: string }[];
  events: Ev[];
};

const ACTOR_KIND: Record<string, keyof typeof ROLE_COLOR> = { localPolice: "agency", cbi: "agency", localCourt: "court", highCourt: "court", sethu: "sethu", anonymous: "public" };
const LABEL: Record<string, string> = { localPolice: "Local Police", cbi: "CBI", localCourt: "Local Court", highCourt: "High Court", sethu: "Sethu", anonymous: "Anonymous", davy: "Davy Jones", sparrow: "Sparrow", will: "Will Turner", sherlock: "Sherlock", moriarty: "Moriarty" };
const ok = (s: string) => /^(active|approved)/i.test(s);

export default function SethuPage() {
  const { data, refresh } = usePoll<View>("/api/sethu", 2500);
  const { busy, toast, setToast, run } = useAction();
  const [confirm, setConfirm] = useState(false);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <RoleHeader role="Network · Sethu" title="Registry, chain and activity" sub="Four issuers, one trust registry. Every credential, revocation, presentation and custody move on the case shows up here with Sethu's checks." color={ROLE_COLOR.sethu} />
      <Toast toast={toast} onClose={() => setToast(null)} />
      {!data ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          <Card>
            <CardHeader title="Network activity" />
            {data.events.length === 0 && <Empty>No activity yet.</Empty>}
            <ol className="divide-y divide-line">
              {data.events.map((e) => (
                <li key={e.id} className="flash-in grid grid-cols-[92px_1fr] gap-3 px-5 py-3">
                  <span className="pt-0.5 font-mono text-[11.5px] text-muted">{fmtTime(e.at)}</span>
                  <div className="space-y-1.5">
                    <p className="text-[13.5px]">
                      <span className="mr-2 rounded px-1.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: ROLE_COLOR[ACTOR_KIND[e.actor] ?? "people"] }}>
                        {LABEL[e.actor] ?? e.actor}
                      </span>
                      <span className="mr-1.5 font-mono text-[11px] uppercase text-muted">{e.type}</span>
                      {e.ok === false && <span className="mr-1 text-red-600">✗</span>}
                      {e.summary}
                    </p>
                    <CheckChips checks={e.checks} />
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <div className="space-y-6">
            <Card accent={ROLE_COLOR.sethu}>
              <CardHeader title="Connection" right={<span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${data.down ? "bg-red-100 text-red-700" : data.mode === "live" ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"}`}>{data.down ? "DOWN" : data.mode === "live" ? "Live Sethu" : "Mock Sethu"}</span>} />
              <div className="space-y-3 p-5 text-[13px]">
                <p>
                  Files: <b>{data.ipfs === "live" ? "IPFS (Kubo)" : "local store, mock CIDs"}</b>
                </p>
                <Button variant={data.down ? "primary" : "danger"} color={ROLE_COLOR.sethu} className="w-full" loading={busy === "down"} onClick={() => run("down", () => api("/api/demo/sethu-down", { down: !data.down })).then(refresh)}>
                  {data.down ? "Restore Sethu" : "Simulate Sethu outage"}
                </Button>
              </div>
            </Card>

            <Card>
              <CardHeader title="Multi-issuer registry" sub="Who may sign which schema, as approved on Sethu" />
              <table className="w-full text-left text-[12.5px]">
                <thead className="text-muted">
                  <tr className="border-b border-line">
                    <th className="px-5 py-2 font-normal">Issuer</th>
                    <th className="font-normal">Schema</th>
                    <th className="pr-5 font-normal">Approval</th>
                  </tr>
                </thead>
                <tbody>
                  {data.registry.map((r) => (
                    <tr key={r.issuer + r.schema_id} className="border-b border-line last:border-0">
                      <td className="px-5 py-2 font-medium">{r.issuer}</td>
                      <td className="font-mono text-[11.5px]">
                        {r.schema_id.replace("praman-", "")} <span className={ok(r.schema) ? "text-emerald-700" : "text-amber-700"}>({r.schema})</span>
                      </td>
                      <td className={`pr-5 ${ok(r.approval) ? "text-emerald-700" : "text-amber-700"}`}>{r.approval}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            <Card>
              <CardHeader title="Identities (DIDs)" />
              <ul className="divide-y divide-line text-[12.5px]">
                {data.identities.map((i) => (
                  <li key={i.key} className="flex items-center justify-between gap-2 px-5 py-2">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: ROLE_COLOR[i.kind] }} />
                      {i.label}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      <code className="select-all truncate font-mono text-[10.5px] text-muted" title={i.did}>
                        {i.did}
                      </code>
                      <CopyButton value={i.did} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Demo" />
              <div className="p-5">
                {confirm ? (
                  <div className="flex items-center gap-2 text-[13px]">
                    <span>Clear all cases, evidence and activity?</span>
                    <Button variant="danger" onClick={() => run("reset", () => api("/api/demo/reset", {}), "Demo reset.").then(() => { setConfirm(false); refresh(); })}>
                      Reset
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirm(false)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button className="w-full" onClick={() => setConfirm(true)}>
                    Reset demo
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}
