"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, Button, Card, CardHeader, Field, inputCls, NeedRole, RoleHeader, ROLE_COLOR, Toast, useAction, useMe, usePoll } from "../../_ui/kit";


export default function NewCasePage() {
  const me = useMe();
  const router = useRouter();
  const { busy, toast, setToast, run } = useAction();
  const [f, setF] = useState({ case_id: "PRM-001", title: "Jones v Sparrow: ownership of the Black Pearl", plaintiff: "davy", defendant: "sparrow", asset_name: "Black Pearl" });
  const people = usePoll<{ people?: { key: string; label: string; username: string }[] }>("/api/people", 5000);
  const PEOPLE = (people.data?.people ?? []).map((p) => [p.key, p.label]);

  if (me?.kind !== "agency") return <main className="px-4 py-12"><NeedRole me={me} kinds={["agency"]} what="Only a law enforcement agency can open a case." /></main>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = await run("create", () => api<{ case: { case_id: string } }>("/api/cases", f));
    if (r.case) router.push(`/cases/${r.case.case_id}`);
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
      <RoleHeader role={`Agency · ${me.label}`} title="Create a case" sub="Signs version 1 of the Case credential and sends a copy to each party's wallet. A disputed item is registered on Sethu's chain in the Local Court's custody." color={ROLE_COLOR.agency} />
      <Toast toast={toast} onClose={() => setToast(null)} />
      <Card accent={ROLE_COLOR.agency}>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Field label="Case ID">
              <input className={inputCls} value={f.case_id} onChange={(e) => setF({ ...f, case_id: e.target.value })} />
            </Field>
            <Field label="Title">
              <input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["plaintiff", "defendant"] as const).map((k) => (
              <Field key={k} label={k === "plaintiff" ? "Plaintiff" : "Defendant"}>
                <select className={inputCls} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
                  {PEOPLE.map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
          <Field label="Disputed item (optional)" hint="Registered as an asset on Sethu's chain; the judgment releases it to the winner">
            <input className={inputCls} value={f.asset_name} onChange={(e) => setF({ ...f, asset_name: e.target.value })} />
          </Field>
          <p className="text-[13px] text-muted">Starts in the <b className="text-ink">Local Court</b>, status <b className="text-ink">ongoing</b>.</p>
          <Button variant="primary" color={ROLE_COLOR.agency} className="w-full py-2.5" loading={busy === "create"}>
            Sign & open case
          </Button>
        </form>
      </Card>
      <RegisterPerson onDone={people.refresh} />
    </main>
  );
}

// Registers a new person: creates their DID on Sethu and a login with a one-time password.
function RegisterPerson({ onDone }: { onDone: () => void }) {
  const { busy, toast, setToast, run } = useAction();
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<{ label: string; username: string; did: string; password: string } | null>(null);
  return (
    <Card>
      <CardHeader title="Register a person" sub="Creates a holder DID on Sethu (counts against the team's DID quota) and a login for them" />
      <form
        className="space-y-3 p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await run("reg", () => api<{ person?: { label: string; username: string; did: string; password: string } }>("/api/people", { label }));
          if (r.person) {
            setMade(r.person);
            setLabel("");
            onDone();
          }
        }}
      >
        <Toast toast={toast} onClose={() => setToast(null)} />
        <div className="flex gap-2">
          <input className={`${inputCls} flex-1`} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Full name (≤ 20 characters)" maxLength={20} />
          <Button variant="primary" color={ROLE_COLOR.agency} loading={busy === "reg"} disabled={label.trim().length < 2}>
            Create DID & login
          </Button>
        </div>
        {made && (
          <div className="rounded-lg bg-emerald-50 p-3 text-[13px] text-emerald-900">
            <p>
              <b>{made.label}</b> registered. User name <b>{made.username}</b>, one-time password <code className="rounded bg-white px-1">{made.password}</code>. Hand these over; it won&apos;t be shown again.
            </p>
            <p className="break-all font-mono text-[11px]">{made.did}</p>
          </div>
        )}
      </form>
    </Card>
  );
}
