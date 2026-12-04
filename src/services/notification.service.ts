import { Appointment } from '../models/appointment.model.js';
import { isMailConfigured, sendMail } from './mail.service.js';
import { isReminderDue } from './notification.rules.js';

interface MailAppointment {
  id: string;
  status: string;
  startAt: Date;
  professional: { name: string; specialty?: string | null; timezone: string };
  appointmentType: { name: string; preparationNotes?: string | null };
  patient: { name: string; email: string };
  notifications?: { reminderSentAt?: Date | null } | null;
}

const populate = [
  { path: 'professional', select: 'name specialty timezone' },
  { path: 'appointmentType', select: 'name preparationNotes' },
  { path: 'patient', select: 'name email' }
];

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const when = (appointment: MailAppointment) => new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'full', timeStyle: 'short', timeZone: appointment.professional.timezone
}).format(appointment.startAt);

function layout(title: string, paragraphs: string[]): string {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;color:#17232b">
  <h2 style="color:#0f7b74;margin:0 0 12px">${title}</h2>
  ${paragraphs.map((p) => `<p style="margin:0 0 10px;line-height:1.5">${p}</p>`).join('\n  ')}
  <p style="color:#5d6b75;font-size:12px;margin-top:18px">Mensaje automático de CitaClara.</p>
</div>`;
}

const toText = (html: string) => html.replace(/<br>/g, '\n').replace(/<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/\n{2,}/g, '\n').trim();

// Correo de confirmación al agendar. Un fallo del correo no revierte la cita: queda registrado en notifications.
export async function sendBookingConfirmation(appointmentId: string, manageUrl: string): Promise<void> {
  if (!isMailConfigured()) return;
  const appointment = (await Appointment.findById(appointmentId).populate(populate)) as unknown as MailAppointment | null;
  if (!appointment) return;

  const { professional, appointmentType, patient } = appointment;
  const html = layout('Tu cita está confirmada', [
    `Hola ${esc(patient.name)}, tu cita quedó agendada.`,
    `<strong>${esc(appointmentType.name)}</strong> con ${esc(professional.name)}<br>${when(appointment)}`,
    ...(appointmentType.preparationNotes ? [`<strong>Indicaciones:</strong> ${esc(appointmentType.preparationNotes)}`] : []),
    `Puedes ver, reprogramar o cancelar tu cita y adjuntar tus estudios aquí:<br><a href="${manageUrl}">${manageUrl}</a>`
  ]);
  try {
    await sendMail({ to: patient.email, subject: `Cita confirmada: ${appointmentType.name} con ${professional.name}`, html, text: toText(html) });
    await Appointment.updateOne({ _id: appointmentId }, { $set: { 'notifications.confirmationSentAt': new Date() }, $unset: { 'notifications.confirmationError': 1 } });
  } catch (error) {
    console.error('Confirmation email failed:', error);
    await Appointment.updateOne({ _id: appointmentId }, { $set: { 'notifications.confirmationError': String((error as Error).message).slice(0, 200) } });
  }
}

// Revisa las citas próximas y envía el recordatorio a las que les toca hoy. Lo ejecuta la tarea programada (cron).
export async function sendDueReminders(now = new Date()): Promise<{ checked: number; sent: number; failed: number }> {
  const result = { checked: 0, sent: 0, failed: 0 };
  if (!isMailConfigured()) return result;

  const candidates = (await Appointment.find({
    status: 'scheduled',
    'notifications.reminderSentAt': { $exists: false },
    startAt: { $gt: now, $lt: new Date(now.getTime() + 36 * 3600 * 1000) }
  }).populate(populate)) as unknown as MailAppointment[];

  for (const appointment of candidates) {
    if (!isReminderDue({ ...appointment, reminderSentAt: appointment.notifications?.reminderSentAt }, now, appointment.professional.timezone)) continue;
    result.checked += 1;
    const { professional, appointmentType, patient } = appointment;
    const html = layout('Recordatorio de tu cita de hoy', [
      `Hola ${esc(patient.name)}, te recordamos que hoy tienes cita.`,
      `<strong>${esc(appointmentType.name)}</strong> con ${esc(professional.name)}<br>${when(appointment)}`,
      ...(appointmentType.preparationNotes ? [`<strong>Indicaciones:</strong> ${esc(appointmentType.preparationNotes)}`] : []),
      'Si necesitas reprogramar o cancelar, usa el enlace de tu correo de confirmación.'
    ]);
    try {
      await sendMail({ to: patient.email, subject: `Recordatorio: hoy tienes cita con ${professional.name}`, html, text: toText(html) });
      await Appointment.updateOne({ _id: appointment.id }, { $set: { 'notifications.reminderSentAt': new Date() } });
      result.sent += 1;
    } catch (error) {
      console.error('Reminder email failed:', error);
      await Appointment.updateOne({ _id: appointment.id }, { $set: { 'notifications.reminderError': String((error as Error).message).slice(0, 200) } });
      result.failed += 1;
    }
  }
  return result;
}
