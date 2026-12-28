import { paymentsEnabled, reconcile, verifyEvent } from '../../../lib/paymegate.mjs';

export async function POST(request) {
  if (!paymentsEnabled()) return Response.json({ message: 'Payment service unavailable.' }, { status: 503 });
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ message: 'Invalid event.' }, { status: 400 });
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 65536) {
      await reader.cancel();
      return Response.json({ message: 'Event too large.' }, { status: 413 });
    }
    chunks.push(value);
  }
  const event = verifyEvent(request.headers, Buffer.concat(chunks));
  if (!event) return Response.json({ message: 'Invalid event.' }, { status: 401 });
  try {
    const result = await reconcile(event);
    if (result === 'mismatch') return Response.json({ message: 'Settlement does not match the order.' }, { status: 422 });
    return Response.json({ received: true, result });
  } catch {
    return Response.json({ message: 'Reconciliation unavailable.' }, { status: 503 });
  }
}
