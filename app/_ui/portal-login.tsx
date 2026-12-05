"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, authChanged, Button, Card, Field, inputCls, Toast } from "./kit";
import { PORTALS } from "@/lib/portals";

export { PORTALS };


// One login page per portal. An account only works at its own portal.
export function PortalLogin({ kind }: { kind: keyof typeof PORTALS }) {
  const p = PORTALS[kind];
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [demo, setDemo] = useState<{ username: string; label: string; password: string }[]>([]);
  useEffect(() => {
    api<{ accounts: { username: string; label: string; password: string }[] }>(`/api/auth/demo-accounts?kind=${kind}`).then((d) => setDemo(d.accounts ?? []));
  }, [kind]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await api("/api/auth/login", { kind, username, password });
    setBusy(false);
    if (r.error) return setErr(r.error === "Wrong role, username or password" ? `No ${p.name.toLowerCase()} account matches that user name and password.` : r.error);
    authChanged();
    const next = params.get("next");
    router.push(next && next.startsWith(`/${p.slug}`) ? next : p.home);
  }

  return (
    <main className="rise mx-auto w-full max-w-md px-4 py-16">
      <Card accent={p.color}>
        <form onSubmit={submit} className="space-y-5 p-7">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color: p.color }}>
              {p.name}
            </p>
            <h1 className="mt-2 text-[30px] leading-tight">Welcome back</h1>
            <p className="mt-1 text-[13px] text-muted">For {p.who}. Accounts from other portals are not accepted here.</p>
          </div>
          <Field label="User name" hint={p.hint}>
            <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
          </Field>
          <Field label="Password">
            <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Toast toast={err ? { tone: "error", text: err } : null} onClose={() => setErr(null)} />
          <Button variant="primary" color={p.color} className="w-full py-2.5" loading={busy}>
            Sign in to the {p.name.toLowerCase()}
          </Button>
          {demo.length > 0 && (
            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-3">
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Demo accounts for this portal · click to fill</p>
              <ul className="mt-2 space-y-1">
                {demo.map((a) => (
                  <li key={a.username}>
                    <button
                      type="button"
                      onClick={() => {
                        setUsername(a.username);
                        setPassword(a.password);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-surface"
                    >
                      <span className="font-medium">{a.label}</span>
                      <span className="font-mono text-[12px] text-muted">
                        {a.username} / {a.password}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-center text-[12.5px] text-muted">
            <a className="underline" href="/login">
              Other portals
            </a>
          </p>
        </form>
      </Card>
    </main>
  );
}
