import cron from 'node-cron';
import { env } from '../config/env.js';
import { sendDueReminders } from '../services/notification.service.js';

// Tarea programada: cada día (por defecto a las 7:00) envía los recordatorios de las citas de ese día.
export function startReminderJob(): void {
  cron.schedule(env.reminderCron, () => {
    sendDueReminders()
      .then((result) => console.log('Recordatorios enviados:', result))
      .catch((error: unknown) => console.error('Reminder job failed:', error));
  }, { timezone: env.defaultTimezone });
}
