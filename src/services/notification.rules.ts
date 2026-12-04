import { DateTime } from 'luxon';

// Regla pura del recordatorio: se envía una sola vez, el mismo día de la cita (en la zona del profesional)
// y solo si la cita sigue programada y todavía no empieza.
export function isReminderDue(
  appointment: { status: string; startAt: Date; reminderSentAt?: Date | null },
  now: Date,
  timezone: string
): boolean {
  if (appointment.status !== 'scheduled' || appointment.reminderSentAt) return false;
  if (appointment.startAt.getTime() <= now.getTime()) return false;
  const day = (date: Date) => DateTime.fromJSDate(date, { zone: timezone }).toISODate();
  return day(appointment.startAt) === day(now);
}
