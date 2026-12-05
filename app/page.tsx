import Link from "next/link";
import { Seal } from "./_ui/nav";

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

const PILLARS = [
  ["Signed at every step", "Each agency and court signs its own part of the case as a verifiable credential."],
  ["Revoked for everyone", "Evidence ruled inadmissible fails verification instantly, on every screen."],
  ["Witnesses stay unnamed", "Selective disclosure lets the court see evidence without learning who filed it."],
  ["Checked in your browser", "Signatures, digests, status lists and file hashes, re-verified client-side."],
];

export default function Home() {
  return (
    <main className="w-full">
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <div aria-hidden className="absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brass/20 blur-[120px]" />
        <div aria-hidden className="absolute -bottom-48 left-10 h-[380px] w-[380px] rounded-full bg-agency/30 blur-[120px]" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-16 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:pt-24">
          <div className="rise">
            <p className="inline-flex items-center gap-2 rounded-full border border-brass/40 bg-brass/10 px-3 py-1 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#e2c690]">
              <span className="font-deva text-[14px] normal-case tracking-normal">प्रमाण</span> · proof
            </p>
            <h1 className="mt-6 text-[44px] leading-[1.04] sm:text-[60px]">
              A verifiable trail of <em className="italic text-[#e2c690]">evidence</em> and judgment.
            </h1>
            <p className="mt-6 max-w-xl text-[16.5px] leading-relaxed text-white/70">
              Police, investigators and courts each sign their part of a case on Sethu. Anyone can check the trail. Inadmissible evidence is revoked for everyone. Witnesses can file without being named.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="rounded-lg bg-brass px-5 py-3 text-[14px] font-semibold text-navy shadow-[0_8px_30px_-8px_rgba(176,141,87,0.7)] transition hover:brightness-110">
                Sign in to a portal →
              </Link>
              <Link href="/cases" className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-[14px] font-medium text-white transition hover:bg-white/10">
                Public case record
              </Link>
              <Link href="/anonymous" className="rounded-lg px-5 py-3 text-[14px] font-medium text-white/70 transition hover:text-white">
                Anonymous tip
              </Link>
            </div>
          </div>

          <div className="rise relative hidden lg:block" style={{ animationDelay: "120ms" }}>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Seal size={40} />
                  <div>
                    <p className="font-mono text-[12px] text-white/50">PRM-001 · Case credential v2</p>
                    <p className="font-display text-[18px]">Davy Jones v Capt. Jack Sparrow</p>
                  </div>
                </div>
              </div>
              <ul className="mt-6 space-y-2.5 font-mono text-[12px]">
                {["signature · did:sethu:localcourt", "disclosure digests · 9/9", "status list · not revoked", "schema hash · Case v1", "issuer accreditation", "file hash · sha-256"].map((c) => (
                  <li key={c} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
                    <span className="text-white/75">{c}</span>
                    <span className="text-emerald-300">✓ passed</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-[12px]">
                <span className="text-white/50">Verified without trusting any office</span>
                <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/30">VALID</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative border-t border-white/10">
          <div className="mx-auto grid max-w-6xl divide-white/10 px-4 sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
            {PILLARS.map(([t, d]) => (
              <div key={t} className="py-6 sm:px-5 first:sm:pl-0">
                <p className="text-[13.5px] font-semibold text-white">{t}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-16">
        <section>
          <SectionTitle eyebrow="The parties" title="Four roles. One shared source of truth." />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PARTIES.map((p) => (
              <div key={p.name} className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-16px_rgba(14,26,43,0.25)]">
                <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: p.color }} />
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em]" style={{ color: p.color }}>
                  {p.kind}
                </p>
                <p className="mt-2 font-display text-[19px] leading-snug">{p.name}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{p.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <SectionTitle eyebrow="Walkthrough" title="The demo, step by step." sub="Each person signs in at their own portal with their own account. Screens update live across laptops." />
          <ol className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface">
            {STEPS.map(([who, what, href], i) => (
              <li key={i} className="group grid grid-cols-[44px_1fr] items-start gap-4 border-b border-line px-5 py-4 text-[14px] last:border-0 transition hover:bg-stone-50 sm:grid-cols-[44px_180px_1fr]">
                <span className="font-display text-[20px] leading-none text-brass">{String(i + 1).padStart(2, "0")}</span>
                <Link href={href} className="font-semibold text-ink underline-offset-4 group-hover:underline">
                  {who}
                </Link>
                <span className="col-span-2 leading-relaxed text-stone-700 sm:col-span-1">{what}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}

function SectionTitle({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-brass">
        <span aria-hidden className="h-px w-6 bg-brass" />
        {eyebrow}
      </p>
      <h2 className="mt-2 font-display text-[32px] font-medium leading-tight tracking-tight">{title}</h2>
      {sub && <p className="mt-2 text-[14.5px] text-muted">{sub}</p>}
    </div>
  );
}
