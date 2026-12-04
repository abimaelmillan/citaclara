import { createServer } from 'node:http';
import { app } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { isGoogleConfigured } from './config/google.js';
import { startReminderJob } from './jobs/reminder.job.js';
import { initRealtime } from './realtime/socket.js';
import { isCloudinaryConfigured } from './services/cloudinary.service.js';
import { isMailConfigured } from './services/mail.service.js';

async function start(): Promise<void> {
  await connectDatabase();
  const server = createServer(app);
  initRealtime(server);
  if (isMailConfigured()) startReminderJob();
  server.listen(env.port, () => {
    console.log(`CitaClara escuchando en http://localhost:${env.port}`);
    if (!isGoogleConfigured()) console.log('Google no está configurado: el login con Google y Calendar están deshabilitados.');
    if (!isCloudinaryConfigured()) console.log('Cloudinary no está configurado: no se pueden subir estudios.');
    if (!isMailConfigured()) console.log('El correo no está configurado: no se envían confirmaciones ni recordatorios.');
  });
}

start().catch((error: unknown) => {
  console.error('No se pudo iniciar CitaClara:', error);
  process.exit(1);
});
