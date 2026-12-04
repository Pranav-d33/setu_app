"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, authChanged, ROLE_COLOR, useMe, usePoll } from "./kit";

type Item = { href: string; label: string; kinds?: string[] };
const ITEMS: Item[] = [
  { href: "/cases", label: "Cases" },
  { href: "/cases/new", label: "Create case", kinds: ["agency"] },
  { href: "/evidence/new", label: "Enter evidence", kinds: ["agency", "people"] },
  { href: "/evidence", label: "View evidence", kinds: ["agency", "court"] },
  { href: "/judge", label: "Give judgment", kinds: ["court"] },
  { href: "/wallet", label: "My wallet", kinds: ["people"] },
  { href: "/anonymous", label: "Anonymous tip" },
  { href: "/sethu", label: "Sethu" },
];

export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const me = useMe();
  const { data } = usePoll<{ mode: string; ipfs: string; down: boolean }>("/api/sethu", 6000);
  const items = ITEMS.filter((i) => !i.kinds || (me && i.kinds.includes(me.kind)));
  const active = (href: string) => (href === "/cases" ? path === "/cases" || /^\/cases\/(?!new)/.test(path) : path.startsWith(href));

  return (
    <nav className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2.5">
        <Link href="/" className="mr-3 flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink text-[13px] text-white">प्र</span>
          Praman
        </Link>
        {items.map((i) => (
          <Link key={i.href} href={i.href} className={`shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${active(i.href) ? "bg-stone-100 text-ink" : "text-muted hover:bg-stone-50 hover:text-ink"}`}>
            {i.label}
          </Link>
        ))}
        <span className="ml-auto flex shrink-0 items-center gap-2 pl-3 text-[12px]">
          {data?.down && <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">Sethu DOWN</span>}
          {data && <span className={`rounded-full px-2 py-0.5 font-semibold ${data.mode === "live" ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"}`}>{data.mode === "live" ? "● Live Sethu" : "Mock Sethu"}</span>}
          {me ? (
            <>
              <span className="rounded-full px-2.5 py-1 font-semibold text-white" style={{ background: ROLE_COLOR[me.kind] }}>
                {me.label}
              </span>
              <button
                className="text-muted hover:text-ink"
                onClick={async () => {
                  await api("/api/auth/logout", {});
                  authChanged();
                  router.push("/login");
                }}
              >
                Log out
              </button>
            </>
          ) : (
            me === null && (
              <Link href="/login" className="rounded-lg bg-ink px-3 py-1.5 font-medium text-white">
                Log in
              </Link>
            )
          )}
        </span>
      </div>
    </nav>
  );
}
