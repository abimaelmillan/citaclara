import { Appointment } from '../models/appointment.model.js';
import { AppointmentDocument } from '../models/appointment-document.model.js';
import { AppError } from '../utils/app-error.js';
import { hashManageToken } from '../utils/manage-token.js';
import { deleteFile, isCloudinaryConfigured, uploadFile } from './cloudinary.service.js';

export const MAX_DOCUMENTS_PER_APPOINTMENT = 5;

interface IncomingFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

async function findAppointmentByToken(token: string) {
  const appointment = await Appointment.findOne({ manageTokenHash: hashManageToken(token) });
  if (!appointment) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'La cita no existe');
  return appointment;
}

export async function listDocumentsByToken(token: string) {
  const appointment = await findAppointmentByToken(token);
  return AppointmentDocument.find({ appointment: appointment._id }).sort({ createdAt: 1 });
}

// Reglas: solo citas activas reciben archivos y cada cita admite como máximo 5.
export async function uploadDocumentByToken(token: string, file: IncomingFile | undefined) {
  if (!isCloudinaryConfigured()) {
    throw new AppError(503, 'STORAGE_NOT_CONFIGURED', 'El almacenamiento de archivos no está configurado');
  }
  const appointment = await findAppointmentByToken(token);
  if (appointment.status !== 'scheduled') {
    throw new AppError(409, 'APPOINTMENT_NOT_ACTIVE', 'Solo se pueden adjuntar archivos a una cita programada');
  }
  if (!file) throw new AppError(400, 'FILE_REQUIRED', 'Adjunta un archivo en el campo "file"');
  if ((await AppointmentDocument.countDocuments({ appointment: appointment._id })) >= MAX_DOCUMENTS_PER_APPOINTMENT) {
    throw new AppError(409, 'DOCUMENT_LIMIT_REACHED', `Cada cita admite como máximo ${MAX_DOCUMENTS_PER_APPOINTMENT} archivos`);
  }

  const uploaded = await uploadFile(file.buffer, file.mimetype, `citaclara/${appointment.professional.toString()}`);
  return AppointmentDocument.create({
    appointment: appointment._id,
    professional: appointment.professional,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    ...uploaded
  });
}

export async function deleteDocumentByToken(token: string, documentId: string): Promise<void> {
  const appointment = await findAppointmentByToken(token);
  const document = await AppointmentDocument.findOne({ _id: documentId, appointment: appointment._id });
  if (!document) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'El archivo no existe');
  if (isCloudinaryConfigured()) await deleteFile(document.publicId, document.resourceType);
  await document.deleteOne();
}

export async function listDocumentsForProfessional(professionalId: string, appointmentId: string) {
  const appointment = await Appointment.exists({ _id: appointmentId, professional: professionalId });
  if (!appointment) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'La cita no existe');
  return AppointmentDocument.find({ appointment: appointmentId }).sort({ createdAt: 1 });
}

export async function countDocumentsByAppointment(appointmentIds: unknown[]): Promise<Map<string, number>> {
  const rows = await AppointmentDocument.aggregate<{ _id: unknown; count: number }>([
    { $match: { appointment: { $in: appointmentIds } } },
    { $group: { _id: '$appointment', count: { $sum: 1 } } }
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}
