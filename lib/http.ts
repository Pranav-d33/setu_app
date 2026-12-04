import { SethuError, SethuUnavailable } from "./sethu";
import { FlowError } from "./praman";
import { AuthError } from "./auth";

// Maps any thrown error to a JSON response the screens can show.
export function errorResponse(e: unknown) {
  if (e instanceof SethuUnavailable) {
    return Response.json(
      { error: `Sethu is unreachable. Nothing was changed. (${e.message})`, unavailable: true, retry_after: e.retryAfter ?? 30 },
      { status: 503, headers: { "Retry-After": String(e.retryAfter ?? 30) } },
    );
  }
  if (e instanceof FlowError || e instanceof AuthError) return Response.json({ error: e.message }, { status: e.status });
  if (e instanceof SethuError) return Response.json({ error: sethuMessage(e), sethu: e.body }, { status: 502 });
  return Response.json({ error: (e as Error).message }, { status: 500 });
}

// Sethu errors look like { error: { code, message } }.
function sethuMessage(e: SethuError) {
  const b = e.body as { error?: { code?: string; message?: string } };
  const msg = b?.error?.message;
  if (msg && /not an approved issuer/i.test(msg)) return `Sethu: ${msg}. An organiser must approve this issuer (see the Sethu screen). To rehearse meanwhile, restart with SETHU_MOCK=1.`;
  if (b?.error?.code === "SCHEMA_NOT_APPROVED") return `Sethu: ${msg}. Waiting for an organiser to approve the schema.`;
  return msg ? `Sethu: ${msg}` : e.message;
}
