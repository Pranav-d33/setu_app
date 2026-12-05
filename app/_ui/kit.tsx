"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// ---------- data ----------
export async function api<T = Record<string, unknown>>(url: string, body?: object): Promise<T & { error?: string; unavailable?: boolean }> {
  const r = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  return r.json();
}

export async function upload<T = Record<string, unknown>>(url: string, form: FormData): Promise<T & { error?: string; unavailable?: boolean }> {
  const r = await fetch(url, { method: "POST", body: form });
  return r.json();
}

export const ROLE_COLOR = { agency: "var(--color-agency)", court: "var(--color-court)", people: "var(--color-people)", public: "var(--color-public)", sethu: "var(--color-sethu)" } as const;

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
export const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const fmtTime = (s: string) => new Date(s).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export const CLAIM_LABELS: Record<string, string> = {
  case_id: "Case",
  filedby: "Filed by",
  date: "Filed on",
  documents_hash: "Document hash",
  document_url: "Document",
  description: "Description",
  is_valid: "Valid at filing",
  status: "Status",
  is_with_higher_court: "With higher court",
  evidence: "Evidence",
  court: "Court",
  plaintiff: "Plaintiff",
  defendant: "Defendant",
  judgment: "Judgment",
  winner: "Winner",
  version: "Version",
};

export const STATUS_LABEL: Record<string, string> = {
  ongoing: "Ongoing",
  pending: "Pending",
  judged: "Judged",
  referred_mediation: "In mediation",
  to_high_court: "At High Court",
};

// ---------- components ----------
export function Card({ children, className = "", accent }: { children: React.ReactNode; className?: string; accent?: string }) {
  return (
    <section className={`relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(14,26,43,0.04),0_8px_24px_-12px_rgba(14,26,43,0.08)] ${className}`}>
      {accent && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${accent}, color-mix(in srgb, ${accent} 30%, var(--color-brass)))` }} />}
      {children}
    </section>
  );
}

export function CardHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost"; color?: string; loading?: boolean };
export function Button({ variant = "secondary", color, loading, className = "", children, disabled, ...rest }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2";
  const styles = {
    primary: "text-white shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_1px_2px_rgba(14,26,43,0.2)] hover:brightness-115",
    secondary: "border border-line bg-surface text-ink hover:border-stone-300 hover:bg-stone-50",
    danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
    ghost: "text-muted hover:bg-stone-100 hover:text-ink",
  }[variant];
  return (
    <button className={`${base} ${styles} ${className}`} style={variant === "primary" ? { background: color ?? "var(--color-ink)" } : undefined} disabled={disabled || loading} {...rest}>
      {loading && <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

const PILL: Record<string, string> = {
  ongoing: "bg-sky-50 text-sky-800 ring-sky-200",
  judged: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  referred_mediation: "bg-violet-50 text-violet-800 ring-violet-200",
  to_high_court: "bg-rose-50 text-rose-800 ring-rose-200",
  admissible: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  inadmissible: "bg-red-50 text-red-800 ring-red-200",
  revoked: "bg-stone-100 text-stone-600 ring-stone-200",
  valid: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  invalid: "bg-red-50 text-red-800 ring-red-200",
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
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] ring-1 ring-inset ${PILL[status] ?? PILL.released}`}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label ?? status}
    </span>;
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
      <span className="text-[12.5px] font-semibold tracking-wide text-ink">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-muted">{hint}</span>}
    </label>
  );
}
export const inputCls = "rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-brass focus:ring-4 focus:ring-brass/15";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-center text-[13px] text-muted">{children}</p>;
}

export function RoleHeader({ role, title, sub, color, right }: { role: string; title: string; sub: string; color: string; right?: React.ReactNode }) {
  return (
    <header className="rise flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div>
        <p className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.16em]" style={{ color }}>
          <span aria-hidden className="h-px w-6" style={{ background: color }} />
          {role}
        </p>
        <h1 className="mt-2 text-[34px] leading-[1.1] text-ink">{title}</h1>
        <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-muted">{sub}</p>
      </div>
      {right}
    </header>
  );
}

export type Me = { key: string; label: string; kind: "agency" | "court" | "people"; did: string } | null;

// The signed-in demo user, shared through a tiny event so the nav updates after login/logout.
export function useMe() {
  const [me, setMe] = useState<Me | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const load = () => api<{ user: Me }>("/api/auth/me").then((d) => alive && setMe(d.user));
    load();
    window.addEventListener("praman-auth", load);
    return () => {
      alive = false;
      window.removeEventListener("praman-auth", load);
    };
  }, []);
  return me;
}
export const authChanged = () => window.dispatchEvent(new Event("praman-auth"));

// Shown wherever a page needs a role the viewer doesn't have.
export function NeedRole({ me, kinds, what }: { me: Me | undefined; kinds: string[]; what: string }) {
  if (me === undefined) return <p className="py-10 text-center text-muted">Loading…</p>;
  if (me && kinds.includes(me.kind)) return null;
  return (
    <Card className="mx-auto max-w-md">
      <div className="space-y-3 p-6 text-center">
        <p className="font-medium">{what}</p>
        <p className="text-[13px] text-muted">This page is for {kinds.join(" or ")} accounts.</p>
        <a href="/login" className="inline-block rounded-lg bg-navy px-4 py-2 text-[13px] font-medium text-white">
          {me ? "Switch account" : "Log in"}
        </a>
      </div>
    </Card>
  );
}
