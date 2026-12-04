import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { api, at, createProfessional, nextMonday, patient, startDatabase, stopDatabase } from '../helpers.js';

// Regresión: reglas de las features anteriores que no deben romperse con los cambios del cierre.
let pro: Awaited<ReturnType<typeof createProfessional>>;

beforeAll(async () => {
  await startDatabase();
  pro = await createProfessional('Dr. Regresion');
});
afterAll(stopDatabase);

describe('Regresión · autenticación', () => {
  test('login correcto devuelve token (200) y uno incorrecto 401', async () => {
    const ok = await api().post('/api/auth/login').send({ email: pro.email, password: 'Prueba12345' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));
    const bad = await api().post('/api/auth/login').send({ email: pro.email, password: 'incorrecta' });
    expect(bad.status).toBe(401);
  });

  test('las rutas privadas exigen token (401) y el correo no se repite (409)', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    const again = await api().post('/api/auth/register').send({ name: 'Otra', email: pro.email, password: 'Prueba12345' });
    expect(again.status).toBe(409);
  });
});

describe('Regresión · configuración de agenda', () => {
  test('no permite bloques de horario empalmados (409) ni inicio después del fin (400)', async () => {
    const overlap = await api().post('/api/availability').set(pro.auth).send({ dayOfWeek: 1, startTime: '10:00', endTime: '12:00' });
    expect(overlap.status).toBe(409);
    const inverted = await api().post('/api/availability').set(pro.auth).send({ dayOfWeek: 2, startTime: '12:00', endTime: '10:00' });
    expect(inverted.status).toBe(400);
  });

  test('un tipo de consulta con citas no se puede borrar (409)', async () => {
    await api().post(`/api/public/professionals/${pro.slug}/appointments`)
      .send({ appointmentTypeId: pro.typeId, startAt: at(nextMonday(), '09:00'), patient: patient(1) });
    const remove = await api().delete(`/api/appointment-types/${pro.typeId}`).set(pro.auth);
    expect(remove.status).toBe(409);
  });
});

describe('Regresión · estados de la cita', () => {
  test('una cita futura no se puede marcar como atendida (409) pero sí cancelar (200)', async () => {
    const list = await api().get('/api/appointments?status=scheduled').set(pro.auth);
    const id = list.body[0].id;
    expect((await api().patch(`/api/appointments/${id}/status`).set(pro.auth).send({ status: 'completed' })).status).toBe(409);
    expect((await api().patch(`/api/appointments/${id}/status`).set(pro.auth).send({ status: 'cancelled' })).status).toBe(200);
  });
});

describe('Regresión · estudios del paciente (sin Cloudinary configurado)', () => {
  test('valida el tipo de archivo (400) y avisa si el almacenamiento no está configurado (503)', async () => {
    const booked = await api().post(`/api/public/professionals/${pro.slug}/appointments`)
      .send({ appointmentTypeId: pro.typeId, startAt: at(nextMonday(), '10:00'), patient: patient(2) });
    const url = `/api/public/appointments/${booked.body.manageToken}/documents`;
    expect((await api().get(url)).body).toEqual([]);
    const text = await api().post(url).attach('file', Buffer.from('hola'), { filename: 'nota.txt', contentType: 'text/plain' });
    expect(text.status).toBe(400);
    expect(text.body.error.code).toBe('INVALID_FILE_TYPE');
    const pdf = await api().post(url).attach('file', Buffer.from('%PDF-1.4'), { filename: 'estudio.pdf', contentType: 'application/pdf' });
    expect(pdf.status).toBe(503);
    expect(pdf.body.error.code).toBe('STORAGE_NOT_CONFIGURED');
  });
});
