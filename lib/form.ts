// Parses and checks the multipart evidence form.
const MAX = 5 * 1024 * 1024;

export async function parseEvidenceForm(form: FormData) {
  const case_id = String(form.get("case_id") ?? "").trim();
  const description = String(form.get("description") ?? "").trim().slice(0, 500);
  const file = form.get("file");
  if (!case_id) return { error: "Case ID is required", status: 400 };
  if (!description) return { error: "Describe the evidence", status: 400 };
  if (!(file instanceof File) || file.size === 0) return { error: "Attach a file", status: 400 };
  if (file.size > MAX) return { error: "File too large (5 MB max)", status: 413 };
  return { case_id, description, file: { buf: Buffer.from(await file.arrayBuffer()), name: file.name.slice(0, 120) } };
}
