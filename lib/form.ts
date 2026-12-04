// Parses and checks the multipart evidence form (one form for every evidence type).
import { TYPE_FIELDS } from "./vault";

const MAX = 8 * 1024 * 1024;
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function parseEvidenceForm(form: FormData, needCase = true) {
  const case_id = text(form, "case_id", 40);
  const type = text(form, "type", 40);
  const title = text(form, "title", 160);
  const description = text(form, "description", 800);
  const file = form.get("file");
  if (needCase && !case_id) return { error: "Case ID is required", status: 400 };
  if (!TYPE_FIELDS[type]) return { error: "Choose the type of evidence", status: 400 };
  if (!title) return { error: "Give a short, non-identifying title", status: 400 };
  if (!description) return { error: "Describe the evidence", status: 400 };
  if (!(file instanceof File) || file.size === 0) return { error: "Attach the file (document, photo, recording or scan)", status: 400 };
  if (file.size > MAX) return { error: "File too large (8 MB max in the demo)", status: 413 };
  const metadata: Record<string, string> = {};
  for (const f of TYPE_FIELDS[type].fields) {
    const v = text(form, `meta_${f.key}`, 200);
    if (v) metadata[f.key] = v;
  }
  const subjectName = text(form, "subject_name", 120);
  const ageRaw = text(form, "subject_age", 3);
  const age = ageRaw === "" ? undefined : Number(ageRaw);
  if (age !== undefined && (!Number.isInteger(age) || age < 0 || age > 130)) return { error: "Age must be a whole number", status: 400 };
  const captured = text(form, "captured_at", 40);
  return {
    case_id,
    type,
    title,
    description,
    location: text(form, "location", 160) || undefined,
    captured_at: captured ? new Date(captured).toISOString() : undefined,
    metadata,
    subject: subjectName || age !== undefined ? { name: subjectName || undefined, age } : undefined,
    file: { buf: Buffer.from(await file.arrayBuffer()), name: file.name.slice(0, 120), mime: file.type },
  };
}
