"use client";

import { useState } from "react";
import { api, Button, Card, CardHeader, Empty, inputCls, RoleHeader, ROLE_COLOR, Toast, useAction, useMe, usePoll } from "../../_ui/kit";
import { CopyText } from "../../_ui/copy";

type Person = { key: string; label: string; username: string };

export default function PeoplePage() {
  const me = useMe();
  const people = usePoll<{ people?: Person[] }>("/api/people", 5000);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      <RoleHeader role={`Law enforcement · ${me?.label ?? ""}`} title="People" sub="Parties and witnesses with a Praman identity. Registering someone creates their DID on Sethu and a citizen-portal account." color={ROLE_COLOR.agency} />
      <RegisterPerson onDone={people.refresh} />
      <Card>
        <CardHeader title="Registered people" />
        {!people.data?.people?.length && <Empty>None yet.</Empty>}
        <ul className="divide-y divide-line">
          {people.data?.people?.map((p) => (
            <li key={p.key} className="flex items-center justify-between px-5 py-2.5 text-[13.5px]">
              <span className="font-medium">{p.label}</span>
              <span className="font-mono text-[12px] text-muted">{p.username}</span>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}

function RegisterPerson({ onDone }: { onDone: () => void }) {
  const { busy, toast, setToast, run } = useAction();
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<{ label: string; username: string; did: string; password: string } | null>(null);
  return (
    <Card accent={ROLE_COLOR.agency}>
      <CardHeader title="Register a person" sub="Creates a holder DID on Sethu (counts against the team's DID quota)" />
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
            Create DID & account
          </Button>
        </div>
        {made && (
          <div className="space-y-1.5 rounded-lg bg-emerald-50 p-3 text-[13px] text-emerald-900">
            <p>
              <b>{made.label}</b> can now sign in at the citizen portal. Hand over these details; the password is not shown again.
            </p>
            <CopyText label="User name" value={made.username} />
            <CopyText label="One-time password" value={made.password} />
            <CopyText label="DID" value={made.did} />
          </div>
        )}
      </form>
    </Card>
  );
}
