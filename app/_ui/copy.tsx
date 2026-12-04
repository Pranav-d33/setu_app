"use client";

import { useState } from "react";

// Copies a value with a visible confirmation. Falls back to selecting the text when the
// Clipboard API is unavailable (e.g. plain http on a LAN address).
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [done, setDone] = useState<"ok" | "fail" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone("ok");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      setDone(ok ? "ok" : "fail");
    }
    setTimeout(() => setDone(null), 1500);
  }
  return (
    <button type="button" onClick={copy} className="shrink-0 rounded border border-line bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted hover:text-ink" aria-label={`Copy ${label}`}>
      {done === "ok" ? "Copied ✓" : done === "fail" ? "Select & copy" : label}
    </button>
  );
}

// A full, selectable value with a copy button: never truncated.
export function CopyText({ label, value, mono = true }: { label?: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      {label && <span className="w-36 shrink-0 pt-0.5 text-[11.5px] text-muted">{label}</span>}
      <code className={`max-h-20 min-w-0 flex-1 select-all overflow-auto break-all rounded bg-white/70 px-1.5 py-0.5 text-[11.5px] ${mono ? "font-mono" : ""}`}>{value}</code>
      <CopyButton value={value} />
    </div>
  );
}

// A block (JSON, token) with a copy button.
export function CopyBlock({ title, value, maxH = "max-h-64" }: { title: string; value: string; maxH?: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-muted">{title}</span>
        <CopyButton value={value} />
      </div>
      <pre className={`${maxH} select-all overflow-auto whitespace-pre-wrap break-all rounded bg-white p-2 font-mono text-[11px]`}>{value}</pre>
    </div>
  );
}
