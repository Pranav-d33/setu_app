import Link from "next/link";
import { PORTALS } from "@/lib/portals";

const MARK: Record<string, string> = { citizen: "C", agency: "LE", court: "§" };

// Portal chooser: each kind of user signs in at their own portal.
export default function LoginChooser() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-10 px-4 py-16">
      <div className="rise max-w-2xl">
        <p className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-brass">
          <span aria-hidden className="h-px w-6 bg-brass" />
          Sign in
        </p>
        <h1 className="mt-2 text-[40px] leading-tight">Choose your portal</h1>
        <p className="mt-2 text-[15px] text-muted">Citizens, agencies and courts each have a separate sign-in and see only what their role allows.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {Object.values(PORTALS).map((p, i) => (
          <Link
            key={p.slug}
            href={`/${p.slug}/login`}
            className="rise group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-6 transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(14,26,43,0.35)]"
            style={{ animationDelay: `${80 * i}ms` }}
          >
            <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: p.color }} />
            <span className="grid h-11 w-11 place-items-center rounded-xl font-display text-[17px] font-semibold text-white" style={{ background: p.color }}>
              {MARK[p.slug]}
            </span>
            <p className="mt-5 font-display text-[21px]">{p.name}</p>
            <p className="mt-1 text-[13px] text-muted">{p.who}</p>
            <p className="mt-8 flex items-center gap-1 text-[13px] font-semibold" style={{ color: p.color }}>
              Sign in <span className="transition group-hover:translate-x-1">→</span>
            </p>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-5 py-4 text-[13.5px] text-muted">
        <span>No account? You can still take part.</span>
        <span className="flex gap-2">
          <Link className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:border-stone-300" href="/anonymous">
            Submit evidence anonymously
          </Link>
          <Link className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:border-stone-300" href="/cases">
            Public case record
          </Link>
        </span>
      </div>
    </main>
  );
}
