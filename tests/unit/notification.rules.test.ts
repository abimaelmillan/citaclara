import { describe, expect, test } from '@jest/globals';
import { isReminderDue } from '../../src/services/notification.rules.js';

// Regla del recordatorio por correo (F5): una vez, el mismo día de la cita y antes de que empiece.
const TZ = 'America/Mexico_City';
const now = new Date('2030-01-07T13:00:00.000Z'); // 07:00 en Ciudad de México
const at = (iso: string) => new Date(iso);

describe('isReminderDue · recordatorio del día', () => {
  test('una cita programada para más tarde el mismo día recibe recordatorio', () => {
    expect(isReminderDue({ status: 'scheduled', startAt: at('2030-01-07T16:00:00.000Z') }, now, TZ)).toBe(true);
  });

  test('no se envía dos veces, ni a citas canceladas, ni a citas que ya empezaron', () => {
    const later = at('2030-01-07T16:00:00.000Z');
    expect(isReminderDue({ status: 'scheduled', startAt: later, reminderSentAt: now }, now, TZ)).toBe(false);
    expect(isReminderDue({ status: 'cancelled', startAt: later }, now, TZ)).toBe(false);
    expect(isReminderDue({ status: 'scheduled', startAt: at('2030-01-07T12:00:00.000Z') }, now, TZ)).toBe(false);
  });

  test('una cita de mañana todavía no recibe recordatorio aunque falten menos de 24 h', () => {
    expect(isReminderDue({ status: 'scheduled', startAt: at('2030-01-08T07:00:00.000Z') }, now, TZ)).toBe(false);
  });
});
