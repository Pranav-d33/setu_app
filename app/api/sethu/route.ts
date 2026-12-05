import { getEvents } from "@/lib/db";
import { identities, ISSUERS, SCHEMAS } from "@/lib/identities";
import { isSimulatingDown, MOCK, registryStatus } from "@/lib/sethu";
import { ipfsLive } from "@/lib/files";

// The network's view: mode, identities, multi-issuer approvals and the activity feed.
export async function GET() {
  const ids = identities();
  const pairs = (Object.keys(ISSUERS) as (keyof typeof SCHEMAS)[]).flatMap((s) =>
    ISSUERS[s].map((k) => ({ issuer: ids.find((i) => i.key === k)!.label, did: ids.find((i) => i.key === k)!.did, schema_id: SCHEMAS[s] })),
  );
  const [events, registry] = await Promise.all([getEvents(), registryStatus(pairs).catch(() => [])]);
  return Response.json({
    mode: MOCK ? "mock" : "live",
    ipfs: ipfsLive() ? "live" : "mock",
    down: await isSimulatingDown(),
    identities: ids.map((i) => ({ key: i.key, label: i.label, kind: i.kind, did: i.did })),
    registry,
    events: events.slice(-80).reverse(),
  });
}
