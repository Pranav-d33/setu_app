"use client";

import { useState } from "react";
import { Button, Field, inputCls, Toast, upload, useAction } from "./kit";

// One form for signed-in filers and for anonymous tips.
export function EvidenceForm({ mode, color, onDone }: { mode: "people" | "agency" | "anonymous"; color: string; onDone?: (r: Record<string, unknown>) => void }) {
  const { busy, toast, setToast, run } = useAction();
  const [caseId, setCaseId] = useState("PRM-001");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [hide, setHide] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [receipt, setReceipt] = useState<{ receipt: string; hash: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    const form = new FormData();
    form.set("case_id", caseId);
    form.set("description", description);
    form.set("file", file);
    if (mode === "people" && hide) form.set("hide_identity", "on");
    if (mode === "anonymous" && username) {
      form.set("username", username);
      form.set("password", password);
    }
    const url = mode === "anonymous" ? "/api/evidence/anonymous" : "/api/evidence";
    const r = await run("file", () => upload<{ evidence?: { receipt?: string; hash?: string } }>(url, form), mode === "anonymous" ? "Submitted. Your identity was not sent to the court." : "Evidence signed and filed with the court.");
    if (r.evidence) {
      if (r.evidence.receipt) setReceipt({ receipt: r.evidence.receipt, hash: r.evidence.hash ?? "" });
      setDescription("");
      setFile(null);
      (e.target as HTMLFormElement).reset();
      onDone?.(r.evidence);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <Toast toast={toast} onClose={() => setToast(null)} />
      <Field label="Case ID" hint="Required">
        <input className={inputCls} value={caseId} onChange={(e) => setCaseId(e.target.value)} required />
      </Field>
      <Field label="What is it?">
        <input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Ship's register page showing the Black Pearl's owner" required />
      </Field>
      <Field label="Document or photo" hint="Hashed with SHA-256 and pinned to IPFS. The hash goes into the signed credential.">
        <input type="file" className={`${inputCls} text-[12px]`} onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
      </Field>

      {mode === "people" && (
        <label className="flex items-start gap-2.5 rounded-lg border border-line p-3 text-[13px]">
          <input type="checkbox" className="mt-0.5" checked={hide} onChange={(e) => setHide(e.target.checked)} />
          <span>
            <b>Hide my identity from the court</b>
            <span className="block text-muted">Your DID stays inside the signed credential but is not disclosed. The court can still verify the evidence is genuine.</span>
          </span>
        </label>
      )}
      {mode === "agency" && <p className="text-[13px] text-muted">Signed by your agency and filed with the court hearing the case.</p>}
      {mode === "anonymous" && (
        <details className="rounded-lg border border-line p-3 text-[13px]">
          <summary className="cursor-pointer font-medium">Optional: keep a copy in your Praman wallet</summary>
          <p className="mt-2 text-muted">Your identity is still withheld from the court. Leave blank to stay fully anonymous.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input className={inputCls} placeholder="Praman user name" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
            <input className={inputCls} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
          </div>
        </details>
      )}
      <Button variant="primary" color={color} className="w-full py-2.5" loading={busy === "file"} disabled={!file}>
        {mode === "anonymous" ? "Submit anonymously" : "Sign & file evidence"}
      </Button>
      {receipt && (
        <div className="rounded-lg bg-emerald-50 p-3 text-[12.5px] text-emerald-900">
          <p className="font-medium">Receipt (keep it to prove your submission later)</p>
          <p className="break-all font-mono text-[11px]">{receipt.receipt}</p>
          <p className="break-all font-mono text-[11px]">{receipt.hash}</p>
        </div>
      )}
    </form>
  );
}
