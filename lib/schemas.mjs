// Praman's two credential schemas, shared by the setup script and the app.
// Arrays: Sethu accepts them in schemas (another team's approved schema uses one);
// issuance with an array claim is confirmed by the first live issue.

const str = (description, extra = {}) => ({ type: "string", description, ...extra });
const did = (description) => str(description, { pattern: "^did:(sethu|key):[A-Za-z0-9]+$", maxLength: 100 });

export const evidenceSchema = {
  name: "Praman Evidence",
  credential_type: "PramanEvidence",
  properties: {
    case_id: str("Case the evidence is filed in", { maxLength: 40 }),
    filedby: did("DID of whoever filed it; may be withheld from the court"),
    date: str("When it was filed (RFC 3339)", { format: "date-time" }),
    documents_hash: str("SHA-256 of the document", { pattern: "^0x[0-9a-f]{64}$" }),
    document_url: str("ipfs:// URI of the document", { maxLength: 200 }),
    description: str("What the evidence is", { maxLength: 500 }),
    is_valid: { type: "boolean", description: "True at filing; admissibility is shown by revocation" },
  },
  required: ["case_id", "date", "documents_hash", "document_url", "description", "is_valid"],
  disclosable: ["document_url", "filedby"],
};

export const caseSchema = {
  name: "Praman Case",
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
