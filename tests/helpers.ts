import { DateTime } from 'luxon';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';

export const TZ = 'America/Mexico_City';
export const api = () => request(app);

let mongo: MongoMemoryServer;

// MongoDB real en memoria: cada archivo de pruebas arranca con una base vacía.
export async function startDatabase(): Promise<void> {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
}

export async function stopDatabase(): Promise<void> {
  await mongoose.disconnect();
  await mongo.stop();
}

// Próximo lunes (siempre en el futuro), en la zona horaria del profesional.
export function nextMonday(): DateTime {
  const today = DateTime.now().setZone(TZ).startOf('day');
  return today.plus({ days: ((8 - today.weekday) % 7) || 7 });
}

export const at = (day: DateTime, time: string) => `${day.toISODate()}T${time}:00.000-06:00`;

// Crea un profesional con un tipo de consulta de 30 min y horario de lunes 09:00–11:00.
export async function createProfessional(name = 'Dra. Prueba') {
  const email = `${name.toLowerCase().replace(/[^a-z]/g, '')}${Date.now()}@test.local`;
  const register = await api().post('/api/auth/register').send({ name, email, password: 'Prueba12345' });
  const token = register.body.token as string;
  const auth = { Authorization: `Bearer ${token}` };
  const type = await api().post('/api/appointment-types').set(auth)
    .send({ name: 'Consulta', durationMinutes: 30, price: 500 });
  await api().post('/api/availability').set(auth).send({ dayOfWeek: 1, startTime: '09:00', endTime: '11:00' });
  return { token, auth, email, slug: register.body.user.slug as string, typeId: type.body.id as string };
}

export const patient = (n = 1) => ({ name: `Paciente ${n}`, email: `paciente${n}@test.local`, phone: '3310000000' });
