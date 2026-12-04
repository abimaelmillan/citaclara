import type { DateTime } from 'luxon';

// Reglas puras del cálculo de horarios libres (sin base de datos), para poder probarlas con Jest.

export interface Slot {
  start: DateTime;
  end: DateTime;
}

export interface TimeBlock {
  startTime: string; // HH:MM
  endTime: string; // HH:MM
}

export interface BusyInterval {
  startAt: Date;
  endAt: Date;
}

export interface BuildSlotsInput {
  dayStart: DateTime; // inicio del día en la zona horaria del profesional
  blocks: TimeBlock[];
  busy: BusyInterval[];
  durationMinutes: number;
  now: number; // milisegundos; los horarios que no empiezan después de este instante se descartan
}

function atTime(day: DateTime, time: string): DateTime {
  const [hour, minute] = time.split(':').map(Number);
  return day.set({ hour, minute, second: 0, millisecond: 0 });
}

// Dos intervalos se empalman si uno empieza antes de que termine el otro.
// Una cita que termina justo cuando empieza un horario no lo bloquea.
export function overlaps(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && endA > startB;
}

// Divide cada bloque de disponibilidad en horarios del tamaño de la consulta.
// Un horario se ofrece si cabe completo dentro del bloque, empieza en el futuro y no se empalma con una cita activa.
export function buildSlots({ dayStart, blocks, busy, durationMinutes, now }: BuildSlotsInput): Slot[] {
  const slots: Slot[] = [];
  const sortedBlocks = [...blocks].sort((a, b) => a.startTime.localeCompare(b.startTime));
  for (const block of sortedBlocks) {
    const blockEnd = atTime(dayStart, block.endTime).toMillis();
    let start = atTime(dayStart, block.startTime);
    while (start.plus({ minutes: durationMinutes }).toMillis() <= blockEnd) {
      const end = start.plus({ minutes: durationMinutes });
      const taken = busy.some((interval) =>
        overlaps(interval.startAt.getTime(), interval.endAt.getTime(), start.toMillis(), end.toMillis()));
      if (start.toMillis() > now && !taken) slots.push({ start, end });
      start = end;
    }
  }
  return slots;
}
