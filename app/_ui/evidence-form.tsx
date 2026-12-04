"use client";

import { useState } from "react";
import { TYPE_FIELDS } from "@/lib/evidence-types";
import { Button, Field, inputCls, Toast, upload, useAction } from "./kit";

type Mode = "people" | "agency" | "anonymous" | "refile";

// One form for every evidence type and every filer: signed-in people and agencies,
// anonymous tips, and an agency re-filing a corrected version.
export function EvidenceForm({ mode, color, onDone, refileId, fixedType, defaults }: { mode: Mode; color: string; onDone?: () => void; refileId?: string; fixedType?: string; defaults?: { title?: string } }) {
  const { busy, toast, setToast, run } = useAction();
  const [caseId, setCaseId] = useState("");
  const [type, setType] = useState(fixedType ?? (mode === "agency" ? "forensic_report" : "document"));
  const [title, setTitle] = useState(defaults?.title ?? "");
  const [description, setDescription] = useState("");
  const [meta, setMeta] = useState<Record<string, string>>({});
  const [location, setLocation] = useState("");
  const [captured, setCaptured] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectAge, setSubjectAge] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [hide, setHide] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [receipt, setReceipt] = useState<{ evidence_id: string; receipt?: string; hash?: string } | null>(null);
  const t = TYPE_FIELDS[type];
  const minor = subjectAge !== "" && Number(subjectAge) < 18;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    const form = new FormData();
    if (mode !== "refile") form.set("case_id", caseId);
    form.set("type", type);
    form.set("title", title);
    form.set("description", description);
    for (const [k, v] of Object.entries(meta)) form.set(`meta_${k}`, v);
    if (location) form.set("location", location);
    if (captured) form.set("captured_at", captured);
    if (subjectName) form.set("subject_name", subjectName);
    if (subjectAge) form.set("subject_age", subjectAge);
    form.set("file", file);
    if (mode === "people" && hide) form.set("hide_identity", "on");
    if (mode === "anonymous" && username) {
      form.set("username", username);
      form.set("password", password);
    }
    const url = mode === "anonymous" ? "/api/evidence/anonymous" : mode === "refile" ? `/api/evidence/${refileId}` : "/api/evidence";
    const r = await run("file", () => upload<{ evidence?: { evidence_id: string; receipt?: string; hash?: string } }>(url, form), mode === "anonymous" ? "Submitted. Your identity was not sent to anyone." : "Deposited in the vault, signed and presented to the court.");
    if (r.evidence) {
      setReceipt(r.evidence);
      (e.target as HTMLFormElement).reset();
      setFile(null);
      setDescription("");
      onDone?.();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <Toast toast={toast} onClose={() => setToast(null)} />
      <div className="grid gap-4 sm:grid-cols-2">
        {mode !== "refile" && (
          <Field label="Case ID" hint="Required">
            <input className={inputCls} value={caseId} onChange={(e) => setCaseId(e.target.value)} placeholder="PRM-001" required />
          </Field>
        )}
        <Field label="Type of evidence">
          <select className={inputCls} value={type} disabled={!!fixedType} onChange={(e) => { setType(e.target.value); setMeta({}); }}>
            {Object.entries(TYPE_FIELDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Title" hint="Shown to everyone, including the public. Don't put names here.">
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ship's register extract, 1720" required />
      </Field>
      <Field label="Description" hint="Selectively disclosed. Hidden from the public, and from the opposing party if the court orders redaction.">
        <textarea className={`${inputCls} h-20`} value={description} onChange={(e) => setDescription(e.target.value)} required />
      </Field>

      <fieldset className="rounded-lg border border-line p-3">
        <legend className="px-1 text-[12px] font-semibold uppercase tracking-wider text-muted">{t.label} details · stored in the vault, hashed into the credential</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {t.fields.map((f) => (
            <Field key={f.key} label={f.label}>
              <input className={inputCls} value={meta[f.key] ?? ""} onChange={(e) => setMeta({ ...meta, [f.key]: e.target.value })} />
            </Field>
          ))}
          <Field label="Captured / seized at">
            <input type="datetime-local" className={inputCls} value={captured} onChange={(e) => setCaptured(e.target.value)} />
          </Field>
          <Field label="Location" hint="Court only">
            <input className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Port Royal docks" />
          </Field>
        </div>
        {t.electronic && <p className="mt-2 text-[12px] text-muted">Electronic record: the vault issues a BSA 2023 s.63 certificate stating its SHA-256 hash.</p>}
      </fieldset>

      <fieldset className="rounded-lg border border-line p-3">
        <legend className="px-1 text-[12px] font-semibold uppercase tracking-wider text-muted">Person the evidence concerns (optional)</legend>
        <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
          <Field label="Name">
            <input className={inputCls} value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />
          </Field>
          <Field label="Age">
            <input className={inputCls} inputMode="numeric" value={subjectAge} onChange={(e) => setSubjectAge(e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>
        {minor ? (
          <p className="mt-2 rounded bg-violet-50 px-2.5 py-1.5 text-[12px] text-violet-900">Minor: name and age will never be disclosed. The court only learns that a minor is involved.</p>
        ) : (
          subjectName && <p className="mt-2 text-[12px] text-muted">Name and age go only to the court; the opposing party and the public don&apos;t see them.</p>
        )}
      </fieldset>

      <Field label="File" hint="Hashed (SHA-256) on deposit. The hash is signed into the credential, so any later change is detectable.">
        <input type="file" className={`${inputCls} text-[12px]`} onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
      </Field>

      {mode === "people" && (
        <label className="flex items-start gap-2.5 rounded-lg border border-line p-3 text-[13px]">
          <input type="checkbox" className="mt-0.5" checked={hide} onChange={(e) => setHide(e.target.checked)} />
          <span>
            <b>Hide my identity, even from the court</b>
            <span className="block text-muted">Your DID is signed into the credential but never disclosed. The court can still verify the evidence is genuine.</span>
          </span>
        </label>
      )}
      {mode === "anonymous" && (
        <details className="rounded-lg border border-line p-3 text-[13px]">
          <summary className="cursor-pointer font-medium">Optional: keep a copy in your Praman wallet</summary>
          <p className="mt-2 text-muted">Your identity is still withheld from everyone. Leave blank to stay fully anonymous.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input className={inputCls} placeholder="Praman user name" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
            <input className={inputCls} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
          </div>
        </details>
      )}
      <Button variant="primary" color={color} className="w-full py-2.5" loading={busy === "file"} disabled={!file}>
        {mode === "anonymous" ? "Submit anonymously" : mode === "refile" ? "Re-file corrected version" : "Deposit, sign & file"}
      </Button>
      {receipt && (
        <div className="rounded-lg bg-emerald-50 p-3 text-[12.5px] text-emerald-900">
          <p className="font-medium">Filed as {receipt.evidence_id}</p>
          {receipt.receipt && <p className="break-all font-mono text-[11px]">Receipt (credential ID): {receipt.receipt}</p>}
          {receipt.hash && <p className="break-all font-mono text-[11px]">Content hash: {receipt.hash}</p>}
        </div>
      )}
    </form>
  );
}
