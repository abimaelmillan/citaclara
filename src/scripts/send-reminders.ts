import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { isMailConfigured } from '../services/mail.service.js';
import { sendDueReminders } from '../services/notification.service.js';

// Ejecuta una vez la misma revisión que hace la tarea programada (útil para probar los recordatorios).
async function run(): Promise<void> {
  if (!isMailConfigured()) console.log('El correo no está configurado (SMTP_*): no se enviará nada.');
  await connectDatabase();
  console.log('Recordatorios:', await sendDueReminders());
  await disconnectDatabase();
}

run().catch(async (error: unknown) => {
  console.error('No se pudieron enviar los recordatorios:', error);
  await disconnectDatabase();
  process.exit(1);
});
