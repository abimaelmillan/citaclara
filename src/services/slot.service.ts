import { DateTime } from 'luxon';
import type { Types } from 'mongoose';
import { Appointment } from '../models/appointment.model.js';
import { Availability } from '../models/availability.model.js';
import { AppError } from '../utils/app-error.js';
import { buildSlots, type Slot } from './slot.rules.js';

export type { Slot };

interface SlotOwner {
  _id: Types.ObjectId;
  timezone: string;
}

// Calcula los horarios libres de un día: consulta los bloques y las citas activas
// en MongoDB y aplica las reglas de slot.rules.ts.
export async function computeSlots(
  professional: SlotOwner,
  durationMinutes: number,
  day: DateTime,
  excludeAppointmentId?: string
): Promise<Slot[]> {
  const dayStart = day.setZone(professional.timezone).startOf('day');
  const dayEnd = dayStart.plus({ days: 1 });

  const [blocks, appointments] = await Promise.all([
    Availability.find({ professional: professional._id, dayOfWeek: dayStart.weekday }).sort({ startTime: 1 }),
    Appointment.find({
      professional: professional._id,
      status: 'scheduled',
      startAt: { $lt: dayEnd.toJSDate() },
      endAt: { $gt: dayStart.toJSDate() },
      ...(excludeAppointmentId ? { _id: { $ne: excludeAppointmentId } } : {})
    }).select('startAt endAt')
  ]);

  return buildSlots({ dayStart, blocks, busy: appointments, durationMinutes, now: Date.now() });
}

export async function assertSlotIsBookable(
  professional: SlotOwner,
  durationMinutes: number,
  startAt: DateTime,
  excludeAppointmentId?: string
): Promise<void> {
  const slots = await computeSlots(professional, durationMinutes, startAt, excludeAppointmentId);
  if (!slots.some((slot) => slot.start.toMillis() === startAt.toMillis())) {
    throw new AppError(409, 'SLOT_UNAVAILABLE', 'El horario seleccionado no está disponible');
  }
}

export function serializeSlot(slot: Slot) {
  return { startAt: slot.start.toISO(), endAt: slot.end.toISO(), time: slot.start.toFormat('HH:mm') };
}
