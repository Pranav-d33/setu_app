// Evidence types and their type-specific fields; shared by the form and the vault.
// Type-specific fields, shown on the entry form and kept in the metadata record.
export const TYPE_FIELDS: Record<string, { label: string; electronic: boolean; fields: { key: string; label: string }[] }> = {
  document: { label: "Document", electronic: false, fields: [{ key: "pages", label: "Pages" }, { key: "doc_kind", label: "Kind (deed, letter, bill…)" }] },
  photo: { label: "Photograph", electronic: true, fields: [{ key: "device", label: "Camera / device" }, { key: "resolution", label: "Resolution" }] },
  video: { label: "Video", electronic: true, fields: [{ key: "device", label: "Camera / device" }, { key: "duration", label: "Duration" }] },
  audio: { label: "Audio", electronic: true, fields: [{ key: "device", label: "Recorder" }, { key: "duration", label: "Duration" }] },
  digital_record: { label: "Digital record (CDR, logs, device image)", electronic: true, fields: [{ key: "source_system", label: "Source system" }, { key: "extraction_tool", label: "Extraction tool" }] },
  physical_object: { label: "Physical object (seized)", electronic: false, fields: [{ key: "malkhana_entry", label: "Malkhana register entry" }, { key: "seal_no", label: "Seal number" }] },
  forensic_report: { label: "Forensic report (FSL)", electronic: true, fields: [{ key: "lab", label: "Laboratory" }, { key: "examiner", label: "Examiner" }] },
  witness_statement: { label: "Witness statement (BNSS s.180)", electronic: false, fields: [{ key: "recorded_by", label: "Recorded by" }, { key: "language", label: "Language" }] },
  expert_opinion: { label: "Expert opinion (BSA s.39)", electronic: false, fields: [{ key: "expert", label: "Expert" }, { key: "field", label: "Field" }] },
};

