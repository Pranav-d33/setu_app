"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, authChanged, ROLE_COLOR, useMe, usePoll } from "./kit";
import { PORTALS } from "@/lib/portals";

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
    <nav className="sticky top-0 z-20 border-b border-white/10 bg-navy/95 text-white backdrop-blur-md">
      {portal && <span aria-hidden className="absolute inset-x-0 top-0 h-[2px]" style={{ background: portal.color }} />}
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2.5">
        <Link href={portal?.home ?? "/"} className="mr-4 flex shrink-0 items-center gap-2.5">
          <Seal />
          <span className="leading-none">
            <span className="font-display text-[19px] tracking-tight">Pramana</span>
            <span className="mt-1 block text-[9.5px] font-semibold uppercase tracking-[0.18em] text-brass">{portal ? portal.name : "Verifiable justice"}</span>
          </span>
        </Link>
        {items.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={`relative shrink-0 rounded-md px-3 py-1.5 text-[13px] font-medium transition ${active(i.href) ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
          >
            {i.label}
            {active(i.href) && <span aria-hidden className="absolute inset-x-3 -bottom-[11px] h-[2px] rounded-full bg-brass" />}
          </Link>
        ))}
        <span className="ml-auto flex shrink-0 items-center gap-2.5 pl-3 text-[12px]">
          {data?.down && <span className="rounded-full bg-red-500/15 px-2.5 py-1 font-semibold text-red-300 ring-1 ring-inset ring-red-400/30">Sethu unreachable</span>}
          {data && (
            <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium text-white/70 ring-1 ring-inset ring-white/15">
              <span className={`h-1.5 w-1.5 rounded-full ${data.mode === "live" ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-white/40"}`} />
              {data.mode === "live" ? "Sethu live" : "Sethu mock"}
            </span>
          )}
          {me ? (
            <>
              <span className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 font-semibold">
                <span className="grid h-5 w-5 place-items-center rounded-full text-[10px] uppercase" style={{ background: ROLE_COLOR[me.kind] }}>
                  {me.label.slice(0, 1)}
                </span>
                {me.label}
              </span>
              <button
                className="text-white/55 transition hover:text-white"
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
              <Link href="/login" className="rounded-md bg-brass px-3.5 py-1.5 font-semibold text-navy transition hover:brightness-110">
                Sign in
              </Link>
            )
          )}
        </span>
      </div>
    </nav>
  );
}

// Brand mark: a brass seal with the Devanagari "प्र".
export function Seal({ size = 32 }: { size?: number }) {
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#d9b97f] via-brass to-[#7d6136] text-navy shadow-[0_0_0_1px_rgba(255,255,255,0.15)_inset,0_2px_8px_rgba(176,141,87,0.35)]" style={{ width: size, height: size }}>
      <span className="absolute inset-[3px] rounded-full border border-navy/30" />
      <span className="font-deva leading-none" style={{ fontSize: size * 0.48 }}>
        प्र
      </span>
    </span>
  );
}
