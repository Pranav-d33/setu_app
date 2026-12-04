// Praman's credential schemas, shared by the setup script and the app.

const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const did = (description) => str(description, { pattern: "^did:(sethu|key):[A-Za-z0-9]+$", maxLength: 100 });
const hash = (description) => str(description, { pattern: "^0x[0-9a-f]{64}$" });

export const EVIDENCE_TYPES = ["document", "photo", "video", "audio", "digital_record", "physical_object", "forensic_report", "witness_statement", "expert_opinion"];
export const DECISIONS = ["admitted", "rejected", "redaction_ordered", "correction_ordered"];

// One envelope for every evidence type. Type-specific details live in the vault's metadata
// record; the credential carries its hash. Identifying fields are selectively disclosable so a
// policy can decide who sees them (e.g. never a minor's name or age).
export const evidenceSchema = {
  name: "Praman Evidence",
  version: "2.0",
  credential_type: "PramanEvidence",
  properties: {
    evidence_id: str("Vault ID, e.g. ESK-2026-000123", { maxLength: 40 }),
    case_id: str("Case it is filed in", { maxLength: 40 }),
    type: str("Kind of evidence", { enum: EVIDENCE_TYPES }),
    title: str("Non-identifying summary", { maxLength: 160 }),
    captured_at: str("When it was captured or seized (RFC 3339)", { format: "date-time" }),
    documents_hash: hash("SHA-256 of the content in the vault"),
    metadata_hash: hash("SHA-256 of the type-specific metadata record"),
    section63_hash: hash("SHA-256 of the BSA s.63 certificate (electronic records)"),
    version: { type: "integer", minimum: 1, description: "Increases when a correction is re-filed" },
    supersedes: str("Evidence credential this version replaces", { maxLength: 64 }),
    description: str("Full description; may identify people", { maxLength: 800 }),
    vault_uri: str("Where the government vault holds it", { maxLength: 200 }),
    location: str("Where it was captured (place or geo)", { maxLength: 160 }),
    filedby: did("Who filed it"),
    subject_name: str("Person the evidence concerns", { maxLength: 120 }),
    subject_age: { type: "integer", minimum: 0, maximum: 130, description: "Age of that person" },
    subject_is_minor: { type: "boolean", description: "Under 18" },
  },
  required: ["evidence_id", "case_id", "type", "title", "captured_at", "documents_hash", "metadata_hash", "version"],
  disclosable: ["description", "vault_uri", "location", "filedby", "subject_name", "subject_age", "subject_is_minor"],
};

export const caseSchema = {
  name: "Praman Case",
  version: "1.0",
  credential_type: "PramanCase",
  properties: {
    case_id: str("Case reference", { maxLength: 40 }),
    status: str("Case status", { enum: ["ongoing", "pending", "judged", "referred_mediation", "to_high_court"] }),
    is_with_higher_court: { type: "boolean", description: "True once referred to the High Court" },
    evidence: { type: "array", description: "Evidence credential IDs", items: { type: "string", maxLength: 64 }, maxItems: 20 },
    court: str("Court currently hearing the case", { maxLength: 80 }),
    plaintiff: did("Plaintiff DID"),
    defendant: did("Defendant DID"),
    involving: did("Other party DID"),
    judgment: str("ipfs:// URI of the judgment", { maxLength: 200 }),
    winner: str("Who the judgment favours", { enum: ["plaintiff", "defendant"] }),
    version: { type: "integer", minimum: 1, description: "Increases with every status change" },
  },
  required: ["case_id", "status", "is_with_higher_court", "evidence", "court", "plaintiff", "defendant", "version"],
  disclosable: ["plaintiff", "defendant", "judgment"],
};

// A court's order on a set of evidence: one decision per item, e.g. "ESK-2026-000123=admitted".
export const rulingSchema = {
  name: "Praman Evidence Ruling",
  version: "1.0",
  credential_type: "PramanRuling",
  properties: {
    ruling_id: str("Order reference", { maxLength: 40 }),
    case_id: str("Case", { maxLength: 40 }),
    court: str("Court that made the order", { maxLength: 80 }),
    date: str("Date of the order (RFC 3339)", { format: "date-time" }),
    decisions: {
      type: "array",
      description: "evidence_id=decision, one per item",
      items: { type: "string", pattern: `^[A-Za-z0-9-]+=(${DECISIONS.join("|")})$`, maxLength: 80 },
      minItems: 1,
      maxItems: 30,
    },
    order_hash: hash("SHA-256 of the written order"),
  },
  required: ["ruling_id", "case_id", "court", "date", "decisions", "order_hash"],
  disclosable: [],
};
