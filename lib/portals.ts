// The three portals: shared by server and client components.
export const PORTALS = {
  people: { slug: "citizen", name: "Citizen portal", who: "Parties, witnesses and the public", color: "var(--color-people)", home: "/citizen", hint: "e.g. davy, sparrow, will" },
  agency: { slug: "agency", name: "Law enforcement portal", who: "Local Police, CBI", color: "var(--color-agency)", home: "/agency", hint: "police or cbi" },
  court: { slug: "court", name: "Court portal", who: "Local Court, High Court", color: "var(--color-court)", home: "/court", hint: "localcourt or highcourt" },
} as const;
