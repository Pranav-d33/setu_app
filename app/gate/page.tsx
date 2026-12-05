"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Card, Field, inputCls, Toast } from "../_ui/kit";

function Gate() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/gate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    setBusy(false);
    if (!r.ok) return setErr("Wrong site password");
    const next = params.get("next");
    // Full reload so the nav and every request pick up the new cookie.
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/login";
  }
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <Card>
        <form onSubmit={submit} className="space-y-4 p-6">
          <div>
            <h1 className="text-[20px] font-semibold">Hosted demo</h1>
            <p className="mt-1 text-[13px] text-muted">Enter the site password to continue. You&apos;ll then sign in to your portal.</p>
          </div>
          <Field label="Site password">
            <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
          </Field>
          <Toast toast={err ? { tone: "error", text: err } : null} onClose={() => setErr(null)} />
          <Button variant="primary" className="w-full py-2.5" loading={busy}>
            Continue
          </Button>
        </form>
      </Card>
    </main>
  );
}

export default function GatePage() {
  return (
    <Suspense>
      <Gate />
    </Suspense>
  );
}
