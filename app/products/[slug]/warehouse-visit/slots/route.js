import { slots, visitMinimum, zone } from '../../../../../lib/appointments.mjs';
import { product } from '../../../../../lib/db.mjs';

export async function GET(request, { params }) {
  const { slug } = await params;
  const lot = product(slug);
  if (!lot || lot.inventory < visitMinimum) return Response.json({ message: 'Product unavailable.' }, { status: 404 });
  const date = new URL(request.url).searchParams.get('date') || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ message: 'Choose a valid appointment date.' }, { status: 422 });
  const times = slots(date).map(({ value, label }) => ({ value, label }));
  return Response.json({ date, slots: times, timezone: zone }, { headers: { 'Cache-Control': 'no-store' } });
}

