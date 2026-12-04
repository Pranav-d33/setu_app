"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, authChanged, Button, Card, Field, inputCls, Toast } from "./kit";

export const PORTALS = {
  people: { slug: "citizen", name: "Citizen portal", who: "Parties, witnesses and the public", color: "var(--color-people)", home: "/citizen", hint: "e.g. davy, sparrow, will" },
  agency: { slug: "agency", name: "Law enforcement portal", who: "Local Police, CBI", color: "var(--color-agency)", home: "/agency", hint: "police or cbi" },
  court: { slug: "court", name: "Court portal", who: "Local Court, High Court", color: "var(--color-court)", home: "/court", hint: "localcourt or highcourt" },
} as const;

// One login page per portal. An account only works at its own portal.
export function PortalLogin({ kind }: { kind: keyof typeof PORTALS }) {
  const p = PORTALS[kind];
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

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
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <Card accent={p.color}>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color: p.color }}>
              {p.name}
            </p>
            <h1 className="mt-1 text-[22px] font-semibold">Sign in</h1>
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
