"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, authChanged, ROLE_COLOR, useMe, usePoll } from "./kit";
import { PORTALS } from "./portal-login";

type Item = { href: string; label: string };
// Each portal has its own navigation; nothing from another role is offered.
const MENU: Record<string, Item[]> = {
  people: [
    { href: "/citizen", label: "My cases & evidence" },
    { href: "/citizen/evidence/new", label: "File evidence" },
    { href: "/cases", label: "Public record" },
  ],
  agency: [
    { href: "/agency", label: "Dashboard" },
    { href: "/agency/cases/new", label: "Open case" },
    { href: "/agency/evidence/new", label: "File evidence" },
    { href: "/agency/evidence", label: "Evidence register" },
    { href: "/agency/people", label: "People" },
    { href: "/sethu", label: "Network" },
  ],
  court: [
    { href: "/court", label: "Docket" },
    { href: "/court/evidence", label: "Evidence before the court" },
    { href: "/sethu", label: "Network" },
  ],
  public: [
    { href: "/cases", label: "Public record" },
    { href: "/anonymous", label: "Anonymous tip" },
    { href: "/sethu", label: "Network" },
  ],
};

export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const me = useMe();
  const { data } = usePoll<{ mode: string; down: boolean }>("/api/sethu", 8000);
  const portal = me ? PORTALS[me.kind] : null;
  const items = MENU[me?.kind ?? "public"];
  const active = (href: string) => path === href || (href.split("/").length > 2 && path.startsWith(href + "/"));

  return (
    <nav className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur" style={portal ? { borderTop: `3px solid ${portal.color}` } : undefined}>
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2.5">
        <Link href={portal?.home ?? "/"} className="mr-3 flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink text-[13px] text-white">प्र</span>
          <span className="leading-tight">
            Praman
            {portal && (
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: portal.color }}>
                {portal.name}
              </span>
            )}
          </span>
        </Link>
        {items.map((i) => (
          <Link key={i.href} href={i.href} className={`shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${active(i.href) ? "bg-stone-100 text-ink" : "text-muted hover:bg-stone-50 hover:text-ink"}`}>
            {i.label}
          </Link>
        ))}
        <span className="ml-auto flex shrink-0 items-center gap-2 pl-3 text-[12px]">
          {data?.down && <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">Sethu unreachable</span>}
          {data && <span className={`rounded-full px-2 py-0.5 font-semibold ${data.mode === "live" ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"}`}>{data.mode === "live" ? "● Sethu" : "Sethu (mock)"}</span>}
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
                Sign out
              </button>
            </>
          ) : (
            me === null && (
              <Link href="/login" className="rounded-lg bg-ink px-3 py-1.5 font-medium text-white">
                Sign in
              </Link>
            )
          )}
        </span>
      </div>
    </nav>
  );
}
