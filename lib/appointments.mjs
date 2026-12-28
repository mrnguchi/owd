import { DateTime } from 'luxon';
import { db } from './db.mjs';

export const zone = 'America/Los_Angeles';
export const slotLength = 50;
export const visitMinimum = 12;

export function slots(date, connection = db(), now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const day = DateTime.fromISO(date, { zone });
  const cutoff = DateTime.fromMillis(now, { zone }).plus({ hours: 45 });
  let earliest = cutoff.startOf('day');
  while (earliest.weekday > 5) earliest = earliest.plus({ days: 1 });
  if (!day.isValid || day.weekday > 5 || day < earliest || day > earliest.plus({ days: 90 })) return [];
  const occupied = connection.prepare(`
    SELECT start FROM appointments WHERE start >= ? AND start < ?
    AND (status = 'Confirmed' OR (status = 'Awaiting payment' AND expires > ?))
  `).all(day.toUTC().toISO(), day.plus({ days: 1 }).toUTC().toISO(), new Date(now).toISOString());
  const taken = new Set(occupied.map(row => row.start));
  const results = [];
  const end = day.set({ hour: 17 });
  for (let cursor = day.set({ hour: 9 }); cursor.plus({ minutes: slotLength }) <= end; cursor = cursor.plus({ minutes: slotLength })) {
    const start = cursor.toUTC().toISO();
    if (cursor.toMillis() < cutoff.toMillis() || taken.has(start)) continue;
    const finish = cursor.plus({ minutes: slotLength });
    results.push({ value: cursor.toFormat('HH:mm'), label: cursor.toFormat('h:mm a') + ' – ' + finish.toFormat('h:mm a'), start, end: finish.toUTC().toISO() });
  }
  return results;
}

export function visitTime(value) {
  return DateTime.fromISO(value, { zone }).toFormat('ccc, MMM d, yyyy, h:mm a ZZZZ');
}

export function visitStatus(visit, now = Date.now()) {
  return visit.status === 'Awaiting payment' && Date.parse(visit.expires) <= now ? 'Expired' : visit.status;
}

export const visitThreshold = 60_000;
export const visitPercent = 35;
export const appointmentDue = total => total < visitThreshold ? total : Math.round(total * visitPercent / 100);


