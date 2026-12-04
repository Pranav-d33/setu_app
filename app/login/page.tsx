"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, authChanged, Button, Card, Field, inputCls, ROLE_COLOR, Toast } from "../_ui/kit";

const KINDS = [
  { kind: "people", label: "People", users: [["davy", "Davy Jones"], ["sparrow", "Capt Jack Sparrow"], ["will", "Will Turner"], ["sherlock", "Sherlock Holmes"], ["moriarty", "Prof Moriarty"]] },
  { kind: "agency", label: "Agency", users: [["police", "Local Police"], ["cbi", "CBI"]] },
  { kind: "court", label: "Court", users: [["localcourt", "Local Court"], ["highcourt", "High Court"]] },
] as const;

const HOME: Record<string, string> = { people: "/wallet", agency: "/cases", court: "/judge" };

export default function LoginPage() {
  const router = useRouter();
  const [kind, setKind] = useState<"people" | "agency" | "court">("agency");
  const [username, setUsername] = useState("police");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const k = KINDS.find((x) => x.kind === kind)!;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await api("/api/auth/login", { kind, username, password });
    setBusy(false);
    if (r.error) return setErr(r.error);
    authChanged();
    router.push(HOME[kind]);
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <Card>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div>
            <h1 className="text-[22px] font-semibold">Log in to Praman</h1>
            <p className="mt-1 text-[13px] text-muted">Each person has their own account and password (see demo-logins.local.md on the presenter&apos;s laptop). Demo authentication, not for production.</p>
          </div>
          <fieldset>
            <legend className="mb-2 text-[13px] font-medium">I am</legend>
            <div className="grid grid-cols-3 gap-2">
              {KINDS.map((x) => (
                <label
                  key={x.kind}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-[13px] font-medium"
                  style={kind === x.kind ? { borderColor: ROLE_COLOR[x.kind], background: "white", boxShadow: `0 0 0 1px ${ROLE_COLOR[x.kind]}` } : { borderColor: "var(--color-line)" }}
                >
                  <input
                    type="checkbox"
                    checked={kind === x.kind}
                    onChange={() => {
                      setKind(x.kind);
                      setUsername(x.users[0][0]);
                    }}
                  />
                  {x.label}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="User name">
            <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          </Field>
          <div className="-mt-2 flex flex-wrap gap-1.5">
            {k.users.map(([u, n]) => (
              <button type="button" key={u} onClick={() => setUsername(u)} className={`rounded-full border px-2.5 py-0.5 text-[12px] ${username === u ? "border-ink" : "border-line text-muted"}`}>
                {n}
              </button>
            ))}
          </div>
          <Field label="Password">
            <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          <Toast toast={err ? { tone: "error", text: err } : null} onClose={() => setErr(null)} />
          <Button variant="primary" color={ROLE_COLOR[kind]} className="w-full py-2.5" loading={busy}>
            Log in as {k.label.toLowerCase()}
          </Button>
          <p className="text-center text-[13px] text-muted">
            Want to report something without an account? <a className="underline" href="/anonymous">Submit an anonymous tip</a>
          </p>
        </form>
      </Card>
    </main>
  );
}
