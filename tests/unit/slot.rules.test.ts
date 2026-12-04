import { describe, expect, test } from '@jest/globals';
import { DateTime } from 'luxon';
import { buildSlots, overlaps } from '../../src/services/slot.rules.js';

// Feature seleccionada: Agendamiento de citas → cálculo de horarios libres (reglas puras).
const TZ = 'America/Mexico_City';
const day = DateTime.fromISO('2030-01-07', { zone: TZ }).startOf('day'); // lunes
const at = (time: string) => DateTime.fromISO(`2030-01-07T${time}`, { zone: TZ });
const busy = (from: string, to: string) => ({ startAt: at(from).toJSDate(), endAt: at(to).toJSDate() });
const BEFORE_DAY = day.minus({ days: 1 }).toMillis();
const times = (slots: ReturnType<typeof buildSlots>) => slots.map((slot) => slot.start.toFormat('HH:mm'));
const morning = [{ startTime: '09:00', endTime: '11:00' }];

describe('buildSlots · cálculo de horarios libres', () => {
  test('TC-01 Happy Path: divide el bloque en horarios del tamaño de la consulta', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [], durationMinutes: 30, now: BEFORE_DAY });
    expect(times(slots)).toEqual(['09:00', '09:30', '10:00', '10:30']);
    expect(slots[0].end.toFormat('HH:mm')).toBe('09:30');
  });

  test('TC-02 Happy Path: combina varios bloques del día en orden', () => {
    const blocks = [{ startTime: '16:00', endTime: '17:00' }, { startTime: '09:00', endTime: '10:00' }];
    const slots = buildSlots({ dayStart: day, blocks, busy: [], durationMinutes: 30, now: BEFORE_DAY });
    expect(times(slots)).toEqual(['09:00', '09:30', '16:00', '16:30']);
  });

  test('TC-03 Error Case: un horario ocupado por una cita activa no se ofrece', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [busy('10:00', '10:30')], durationMinutes: 30, now: BEFORE_DAY });
    expect(times(slots)).toEqual(['09:00', '09:30', '10:30']);
  });

  test('TC-04 Error Case: una cita de otra duración bloquea todos los horarios que toca', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [busy('09:15', '10:15')], durationMinutes: 30, now: BEFORE_DAY });
    expect(times(slots)).toEqual(['10:30']);
  });

  test('TC-05 Error Case: un día que ya pasó no tiene horarios', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [], durationMinutes: 30, now: day.plus({ days: 1 }).toMillis() });
    expect(slots).toEqual([]);
  });

  test('TC-06 Edge Case: el último horario que termina justo al cierre del bloque sí se ofrece', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [], durationMinutes: 30, now: BEFORE_DAY });
    expect(slots.at(-1)?.end.toFormat('HH:mm')).toBe('11:00');
  });

  test('TC-07 Edge Case: si la consulta no cabe completa antes del cierre, ese horario no se ofrece', () => {
    const slots = buildSlots({ dayStart: day, blocks: [{ startTime: '09:00', endTime: '10:00' }], busy: [], durationMinutes: 45, now: BEFORE_DAY });
    expect(times(slots)).toEqual(['09:00']);
  });

  test('TC-08 Edge Case: un horario que empieza exactamente ahora ya no se ofrece', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [], durationMinutes: 30, now: at('09:30').toMillis() });
    expect(times(slots)).toEqual(['10:00', '10:30']);
  });

  test('TC-09 Edge Case: una cita que termina justo cuando empieza un horario no lo bloquea', () => {
    const slots = buildSlots({ dayStart: day, blocks: morning, busy: [busy('09:00', '09:30')], durationMinutes: 30, now: BEFORE_DAY });
    expect(times(slots)).toEqual(['09:30', '10:00', '10:30']);
  });

  test('TC-10 Edge Case: sin bloques de horario ese día no hay horarios', () => {
    expect(buildSlots({ dayStart: day, blocks: [], busy: [], durationMinutes: 30, now: BEFORE_DAY })).toEqual([]);
  });
});

describe('overlaps · empalme de intervalos', () => {
  test('intervalos contiguos no se empalman; intervalos que se cruzan sí', () => {
    expect(overlaps(0, 10, 10, 20)).toBe(false);
    expect(overlaps(0, 11, 10, 20)).toBe(true);
    expect(overlaps(5, 6, 0, 20)).toBe(true);
  });
});
