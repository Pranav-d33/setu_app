import Link from "next/link";
import { PORTALS } from "../_ui/portal-login";

// Portal chooser: each kind of user signs in at their own portal.
export default function LoginChooser() {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-12">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">Choose your portal</h1>
        <p className="mt-1 text-[14px] text-muted">Citizens, agencies and courts each have a separate sign-in and see only what their role allows.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {Object.values(PORTALS).map((p) => (
          <Link key={p.slug} href={`/${p.slug}/login`} className="rounded-xl border border-line bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md" style={{ borderTop: `3px solid ${p.color}` }}>
            <p className="font-semibold">{p.name}</p>
            <p className="mt-1 text-[13px] text-muted">{p.who}</p>
            <p className="mt-4 text-[13px] font-medium" style={{ color: p.color }}>
              Sign in →
            </p>
          </Link>
        ))}
      </div>
      <p className="text-[13px] text-muted">
        No account? You can still <Link className="underline" href="/anonymous">submit evidence anonymously</Link> or <Link className="underline" href="/cases">check the public case record</Link>.
      </p>
    </main>
  );
}
