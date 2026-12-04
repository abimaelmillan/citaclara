import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { api, at, createProfessional, nextMonday, patient, startDatabase, stopDatabase } from '../helpers.js';

// Feature seleccionada: Agendamiento de citas, probada de punta a punta (HTTP → servicios → MongoDB).
const monday = nextMonday();
let pro: Awaited<ReturnType<typeof createProfessional>>;
const slotsUrl = () => `/api/public/professionals/${pro.slug}/slots?appointmentTypeId=${pro.typeId}&date=${monday.toISODate()}`;
const bookUrl = () => `/api/public/professionals/${pro.slug}/appointments`;
const book = (time: string, n = 1) => api().post(bookUrl()).send({ appointmentTypeId: pro.typeId, startAt: at(monday, time), patient: patient(n) });

beforeAll(async () => {
  await startDatabase();
  pro = await createProfessional();
});
afterAll(stopDatabase);

describe('Agendamiento de citas · API', () => {
  test('TC-11 Happy Path: consulta horarios libres del lunes (200)', async () => {
    const response = await api().get(slotsUrl());
    expect(response.status).toBe(200);
    expect(response.body.slots.map((s: { time: string }) => s.time)).toEqual(['09:00', '09:30', '10:00', '10:30']);
  });

  test('TC-12 Happy Path: agenda una cita y el horario deja de ofrecerse (201)', async () => {
    const response = await book('09:00');
    expect(response.status).toBe(201);
    expect(response.body.appointment.status).toBe('scheduled');
    expect(response.body.manageToken).toEqual(expect.any(String));
    const slots = await api().get(slotsUrl());
    expect(slots.body.slots.map((s: { time: string }) => s.time)).not.toContain('09:00');
  });

  test('TC-13 Error Case: no permite reservar un horario ya ocupado (409)', async () => {
    const response = await book('09:00', 2);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SLOT_UNAVAILABLE');
  });

  test('TC-14 Error Case: rechaza un horario que no está en la cuadrícula de la consulta (409)', async () => {
    const response = await book('09:10', 3);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SLOT_UNAVAILABLE');
  });

  test('TC-15 Error Case: rechaza un horario fuera de la disponibilidad (409)', async () => {
    const response = await book('12:00', 4);
    expect(response.status).toBe(409);
  });

  test('TC-16 Error Case: valida los datos del paciente (400)', async () => {
    const response = await api().post(bookUrl())
      .send({ appointmentTypeId: pro.typeId, startAt: at(monday, '10:00'), patient: { name: 'X', email: 'no-es-correo', phone: '1' } });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('TC-17 Error Case: profesional inexistente o tipo de consulta inactivo (404)', async () => {
    const ghost = await api().post('/api/public/professionals/no-existe/appointments')
      .send({ appointmentTypeId: pro.typeId, startAt: at(monday, '10:00'), patient: patient(5) });
    expect(ghost.status).toBe(404);
    await api().patch(`/api/appointment-types/${pro.typeId}`).set(pro.auth).send({ active: false });
    const inactive = await book('10:00', 5);
    expect(inactive.status).toBe(404);
    await api().patch(`/api/appointment-types/${pro.typeId}`).set(pro.auth).send({ active: true });
  });

  test('TC-18 Edge Case: dos pacientes reservan el mismo horario al mismo tiempo; solo uno lo obtiene', async () => {
    const [a, b] = await Promise.all([book('10:30', 6), book('10:30', 7)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  });

  test('TC-19 Edge Case: cancelar una cita libera su horario', async () => {
    const booked = await book('10:00', 8);
    expect(booked.status).toBe(201);
    const cancel = await api().patch(`/api/public/appointments/${booked.body.manageToken}/cancel`);
    expect(cancel.status).toBe(200);
    const slots = await api().get(slotsUrl());
    expect(slots.body.slots.map((s: { time: string }) => s.time)).toContain('10:00');
  });

  test('TC-20 Edge Case: reprogramar a un horario libre conserva la cita y libera el anterior', async () => {
    const booked = await book('09:30', 9);
    const moved = await api().patch(`/api/public/appointments/${booked.body.manageToken}/reschedule`).send({ startAt: at(monday, '10:00') });
    expect(moved.status).toBe(200);
    expect(moved.body.id).toBe(booked.body.appointment.id);
    const slots = await api().get(slotsUrl());
    const free = slots.body.slots.map((s: { time: string }) => s.time);
    expect(free).toContain('09:30');
    expect(free).not.toContain('10:00');
  });
});
