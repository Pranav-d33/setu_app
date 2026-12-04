import { SethuError, SethuUnavailable } from "./sethu";
import { FlowError } from "./flows";

// Sethu down or rate limited: callers must change nothing and retry after the delay.
export function sethuErrorResponse(e: unknown) {
  if (e instanceof SethuUnavailable) {
    return Response.json(
      { error: e.message, unavailable: true, retry_after: e.retryAfter ?? 30 },
      { status: 503, headers: { "Retry-After": String(e.retryAfter ?? 30) } },
    );
  }
  if (e instanceof FlowError) return Response.json({ error: e.message }, { status: e.status });
  if (e instanceof SethuError) {
    return Response.json({ error: sethuMessage(e), sethu: e.body }, { status: 502 });
  }
  return Response.json({ error: (e as Error).message }, { status: 500 });
}

// Sethu errors look like { error: { code, message } }.
function sethuMessage(e: SethuError) {
  const b = e.body as { error?: { code?: string; message?: string } };
  const msg = b?.error?.message;
  if (msg && /not an approved issuer/i.test(msg)) {
    return `Sethu: ${msg}. An organiser must approve this DID as issuer (check the Sethu screen's registry). To rehearse meanwhile, restart with SETHU_MOCK=1.`;
  }
  return msg ? `Sethu: ${msg}` : e.message;
}
