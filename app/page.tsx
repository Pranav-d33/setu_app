import Link from "next/link";

const PARTIES = [
  { kind: "Issuer", name: "Local Police · CBI", desc: "Open cases and sign evidence (their own, and people's on their behalf).", color: "var(--color-agency)" },
  { kind: "Issuer", name: "Local Court · High Court", desc: "Re-sign the case at every step, rule evidence inadmissible, deliver judgment.", color: "var(--color-court)" },
  { kind: "Holder", name: "Parties and witnesses", desc: "Get a signed copy of every case change; file evidence, hiding their name if they choose.", color: "var(--color-people)" },
  { kind: "Verifier", name: "Courts and the public", desc: "Check any record on Sethu without trusting the office that produced it.", color: "var(--color-public)" },
];

// [who logs in, what they do, where]
const STEPS: [string, string, string][] = [
  ["Sethu", "Reset demo. Show the registry: 4 issuers approved across 2 schemas.", "/sethu"],
  ["Agency · police", "Create case PRM-001: Davy Jones v Capt Jack Sparrow over the Black Pearl. The Pearl goes on chain in Local Court custody.", "/cases/new"],
  ["People · davy", "Enter evidence: a “bill of sale”, filed under his name.", "/evidence/new"],
  ["Agency · cbi", "Enter evidence: forensic report on the bill of sale, signed by the CBI, a second issuer on the same case.", "/evidence/new"],
  ["People · sparrow", "Wallet: “You have been named as defendant”.", "/wallet"],
  ["Court · localcourt", "Open PRM-001 → Refer to High Court. v2 is signed by the Local Court, v1 revoked; custody moves on chain.", "/judge"],
  ["Court · highcourt", "View evidence → Demo: alter the stored file → Verify + re-hash: file altered. Rule inadmissible → revoked, red for everyone.", "/evidence"],
  ["Anonymous", "No login. Will Turner submits a sketch proving the Pearl is Sparrow's (optionally keeping a wallet copy). Filed by: hidden.", "/anonymous"],
  ["Court · highcourt", "Verify the anonymous evidence: green, filer never revealed. Attack: replay at the Local Court → holder_binding fails.", "/evidence"],
  ["Court · highcourt", "Give judgment for the defendant with the judgment PDF. v3 signed by the High Court; the Pearl is released to Sparrow on chain.", "/judge"],
  ["Public", "Log out → Cases → Verify public record: judgment shown, parties hidden by selective disclosure.", "/cases"],
  ["Sethu", "Walk the feed: every signature, revocation and presentation, by four different issuers, with checks.", "/sethu"],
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
            Log in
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
          <p className="text-[13px] text-muted">Log in as each role in turn (user names in bold; one shared demo password). Screens update live.</p>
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
