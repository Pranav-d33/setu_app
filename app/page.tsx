import Link from "next/link";

const PARTIES = [
  { kind: "Issuer", name: "Local Police · CBI", desc: "Open cases and sign evidence (their own, and people's on their behalf).", color: "var(--color-agency)" },
  { kind: "Issuer", name: "Local Court · High Court", desc: "Re-sign the case at every step, rule evidence inadmissible, deliver judgment.", color: "var(--color-court)" },
  { kind: "Holder", name: "Parties and witnesses", desc: "Get a signed copy of every case change; file evidence, hiding their name if they choose.", color: "var(--color-people)" },
  { kind: "Verifier", name: "Courts and the public", desc: "Check any record on Sethu without trusting the office that produced it.", color: "var(--color-public)" },
];

// [who logs in, what they do, where]
const STEPS: [string, string, string][] = [
  ["Sethu", "Reset demo. The registry shows 4 issuers across 3 schemas, each approval live from Sethu.", "/sethu"],
  ["Agency · police", "Create case PRM-001: Davy Jones v Capt Jack Sparrow. The Black Pearl goes on chain in Local Court custody. Sparrow's wallet is notified.", "/agency/cases/new"],
  ["People · davy", "Enter evidence: a document (bill of sale). It is deposited in the vault, hashed, signed by the police and presented to the court.", "/citizen/evidence/new"],
  ["Agency · cbi", "Enter evidence: a photo of the hull carving with a 14-year-old deckhand in it. Same case, second issuer. Disclosure policy: the court learns only “minor involved”.", "/agency/evidence/new"],
  ["People · sparrow", "Open the case: the same evidence, but the opposing-party view. No location, no filer, no names. Audit on Sethu: hidden claims are only digests.", "/cases"],
  ["Court · localcourt", "One order on the set: admit the photo with redaction, reject the bill of sale (revoked), send the statement back for correction. Signed as a Ruling credential.", "/court"],
  ["Agency · cbi", "Re-file the corrected statement: v2 supersedes v1 and revokes it.", "/agency/evidence"],
  ["Court · localcourt", "Refer to the High Court. Case v2 is signed by the court, v1 revoked; every evidence item's custody moves on chain.", "/court"],
  ["Anonymous", "Will Turner files a sketch with no login. Nobody, not even the court, sees who filed it.", "/anonymous"],
  ["Court · highcourt", "Demo: alter the vault copy → Audit: file integrity fails. Replay a proof at the Local Court: holder_binding fails.", "/court/evidence"],
  ["Court · highcourt", "Give judgment for the defendant. The Pearl is released to Sparrow on chain.", "/court"],
  ["Anyone", "On any credential press “Audit in my browser”: signature against the DID document, every disclosure digest, status-list bits, schema hash, accreditation, file hash and custody, each with its Sethu source URL.", "/cases"],
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10">
      <header className="max-w-3xl">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">Praman · प्रमाण · proof</p>
        <h1 className="mt-2 text-[34px] font-semibold leading-tight tracking-tight">A verifiable trail of evidence and judgment</h1>
        <p className="mt-3 text-[16px] text-muted">
          Police, investigators and courts each sign their part of a case on Sethu. Anyone can check the trail. Evidence ruled inadmissible is revoked for everyone. Witnesses can file without being named.
        </p>
        <div className="mt-5 flex gap-2">
          <Link href="/login" className="rounded-lg bg-ink px-4 py-2 text-[14px] font-medium text-white">
            Sign in to a portal
          </Link>
          <Link href="/anonymous" className="rounded-lg border border-line bg-white px-4 py-2 text-[14px] font-medium">
            Submit an anonymous tip
          </Link>
          <Link href="/cases" className="rounded-lg border border-line bg-white px-4 py-2 text-[14px] font-medium">
            Public case record
          </Link>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PARTIES.map((p) => (
          <div key={p.name} className="rounded-xl border border-line bg-white p-4" style={{ borderTop: `3px solid ${p.color}` }}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: p.color }}>
              {p.kind}
            </p>
            <p className="mt-1 font-semibold">{p.name}</p>
            <p className="mt-1.5 text-[13px] text-muted">{p.desc}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-line bg-white">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-semibold">Demo script</h2>
          <p className="text-[13px] text-muted">Each person signs in at their own portal (citizen, law enforcement or court) with their own account (passwords in demo-logins.local.md on the presenter&apos;s laptop). Screens update live.</p>
        </div>
        <ol className="divide-y divide-line">
          {STEPS.map(([who, what, href], i) => (
            <li key={i} className="grid grid-cols-[32px_150px_1fr] items-start gap-3 px-5 py-3 text-[14px]">
              <span className="font-mono text-muted">{String(i + 1).padStart(2, "0")}</span>
              <Link href={href} className="font-medium hover:underline">
                {who}
              </Link>
              <span>{what}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
