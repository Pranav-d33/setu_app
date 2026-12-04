// Disclosure policy: which selectively disclosable claims each audience receives.
// The issuer signs every claim once; each audience gets an SD-JWT presentation that reveals
// only what the policy allows. Hidden claims stay as salted digests the audience can't open.
//
// Rules (modelled on BNSS/POCSO protection of minors and of witness identity):
// - A minor's name and age are never disclosed to anyone; the court learns only that the
//   subject is a minor, so it can apply protections.
// - A filer who asked for anonymity is never named, not even to the court.
// - The opposing party (defence) sees what the evidence is and where it's held, but not the
//   capture location or the filer.
// - The public sees no identifying claim at all.
// - A court's redaction order removes the description for everyone except the court.

export type Audience = "court" | "opposing_party" | "public";
export const AUDIENCES: Audience[] = ["court", "opposing_party", "public"];
export const AUDIENCE_LABEL: Record<Audience, string> = { court: "Court", opposing_party: "Opposing party", public: "Public" };
export const DISCLOSABLE = ["description", "vault_uri", "location", "filedby", "subject_name", "subject_age", "subject_is_minor"] as const;

export type PolicyInput = { anonymous: boolean; minor: boolean; hasSubject: boolean; redacted: boolean; present: string[] };
export type Decision = { claim: string; shown: boolean; reason: string };

export function decide(audience: Audience, p: PolicyInput): Decision[] {
  return DISCLOSABLE.filter((c) => p.present.includes(c)).map((claim) => {
    const r = (shown: boolean, reason: string) => ({ claim, shown, reason });
    if (audience === "public") return r(false, "Public sees no identifying claims");
    switch (claim) {
      case "subject_name":
      case "subject_age":
        if (p.minor) return r(false, "Subject is a minor: identity protected");
        return audience === "court" ? r(true, "Court needs the subject's identity") : r(false, "Witness identity withheld from the opposing party");
      case "subject_is_minor":
        return r(audience === "court", audience === "court" ? "Court must know to apply protections" : "Not needed");
      case "filedby":
        if (p.anonymous) return r(false, "Filer asked for anonymity");
        return audience === "court" ? r(true, "Court sees who filed it") : r(false, "Filer withheld from the opposing party");
      case "location":
        return audience === "court" ? r(true, "Court sees where it was captured") : r(false, "Capture location withheld");
      case "description":
        if (p.redacted && audience !== "court") return r(false, "Redacted by court order");
        return r(true, "What the evidence is");
      case "vault_uri":
        return r(true, "Where the vault holds it, for inspection");
      default:
        return r(false, "Not in policy");
    }
  });
}

export const disclosedFor = (audience: Audience, p: PolicyInput) => decide(audience, p).filter((d) => d.shown).map((d) => d.claim);
