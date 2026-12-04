"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// ---------- data ----------
export async function api<T = Record<string, unknown>>(url: string, body?: object): Promise<T & { error?: string; unavailable?: boolean }> {
  const r = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  return r.json();
}

// Polls our own server (not Sethu) so every role's screen stays in sync across tabs and laptops.
export function usePoll<T>(url: string, ms = 2500) {
  const [data, setData] = useState<T | null>(null);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    try {
      const d = await api<T>(url);
      if (alive.current) setData(d as T);
    } catch {}
  }, [url]);
  useEffect(() => {
    alive.current = true;
    const first = setTimeout(refresh, 0);
    const t = setInterval(refresh, ms);
    return () => {
      alive.current = false;
      clearTimeout(first);
      clearInterval(t);
    };
  }, [refresh, ms]);
  return { data, refresh };
}

// Runs an action, tracks busy state and surfaces errors in a toast.
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T & { error?: string; unavailable?: boolean }>, okText?: string) => {
    setBusy(key);
    setToast(null);
    try {
      const res = await fn();
      if (res?.error) setToast({ tone: "error", text: res.unavailable ? `Sethu is unreachable. Nothing was changed. (${res.error})` : res.error });
      else if (okText) setToast({ tone: "ok", text: okText });
      return res;
    } finally {
      setBusy(null);
    }
  }, []);
  return { busy, toast, setToast, run };
}

// ---------- formatting ----------
export const inr = (n: unknown) => "₹ " + Number(n).toLocaleString("en-IN");
export const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const fmtTime = (s: string) => new Date(s).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export const CLAIM_LABELS: Record<string, string> = {
  case_id: "Case reference",
  issuing_unit: "Issuing unit",
  issuing_state: "State",
  legal_basis: "Legal basis",
  amount_inr: "Amount held",
  account_ref: "Account",
  transaction_ref: "Transaction",
  grievance_officer: "Grievance officer",
  rule: "Expiry rule",
  released_amount_inr: "Amount released",
  reason: "Reason",
  released_on: "Released on",
};

// ---------- components ----------
export function Card({ children, className = "", accent }: { children: React.ReactNode; className?: string; accent?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${className}`} style={accent ? { borderTop: `3px solid ${accent}` } : undefined}>
      {children}
    </section>
  );
}

export function CardHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost"; color?: string; loading?: boolean };
export function Button({ variant = "secondary", color, loading, className = "", children, disabled, ...rest }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2";
  const styles = {
    primary: "text-white shadow-sm hover:brightness-110",
    secondary: "border border-line bg-white hover:bg-stone-50",
    danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
    ghost: "text-muted hover:bg-stone-100",
  }[variant];
  return (
    <button className={`${base} ${styles} ${className}`} style={variant === "primary" ? { background: color ?? "var(--color-ink)" } : undefined} disabled={disabled || loading} {...rest}>
      {loading && <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

const PILL: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  held: "bg-amber-50 text-amber-900 ring-amber-200",
  suspended: "bg-sky-50 text-sky-800 ring-sky-200",
  paused: "bg-sky-50 text-sky-800 ring-sky-200",
  released: "bg-stone-100 text-stone-700 ring-stone-200",
  lifted: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  withdrawn: "bg-stone-100 text-stone-700 ring-stone-200",
  lapsed: "bg-stone-100 text-stone-700 ring-stone-200",
  rejected: "bg-red-50 text-red-800 ring-red-200",
  manual: "bg-red-50 text-red-800 ring-red-200",
  pending: "bg-amber-50 text-amber-900 ring-amber-200",
  presented: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  verified: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  failed: "bg-red-50 text-red-800 ring-red-200",
  declined: "bg-stone-100 text-stone-700 ring-stone-200",
};
export function Pill({ status, label }: { status: string; label?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ${PILL[status] ?? PILL.released}`}>{label ?? status}</span>;
}

// Sethu's checks, in order, as chips: the visible "why" behind every decision.
export function CheckChips({ checks }: { checks?: { name: string; passed: boolean; detail?: string }[] }) {
  if (!checks?.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {checks.map((c) => (
        <span key={c.name} title={c.detail} className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] ${c.passed ? "bg-emerald-50 text-emerald-700" : "bg-red-100 font-semibold text-red-700"}`}>
          {c.passed ? "✓" : "✗"} {c.name}
        </span>
      ))}
    </div>
  );
}

export function Toast({ toast, onClose }: { toast: { tone: "error" | "ok"; text: string } | null; onClose: () => void }) {
  if (!toast) return null;
  return (
    <div role="status" className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-[13px] ${toast.tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
      <span>{toast.text}</span>
      <button onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[13px]">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-muted">{hint}</span>}
    </label>
  );
}
export const inputCls = "rounded-lg border border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-stone-400 focus:ring-2 focus:ring-stone-200";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-center text-[13px] text-muted">{children}</p>;
}

export function RoleHeader({ role, title, sub, color, right }: { role: string; title: string; sub: string; color: string; right?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em]" style={{ color }}>
          {role}
        </p>
        <h1 className="mt-1 text-[26px] font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-muted">{sub}</p>
      </div>
      {right}
    </header>
  );
}
