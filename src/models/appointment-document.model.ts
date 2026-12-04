import { Schema, model, type InferSchemaType } from 'mongoose';
import { jsonOptions } from '../utils/json.js';

// Estudio o archivo que el paciente adjunta a su cita. El archivo vive en Cloudinary; aquí solo su referencia.
const appointmentDocumentSchema = new Schema(
  {
    appointment: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
    professional: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    resourceType: { type: String, enum: ['image', 'raw'], required: true }
  },
  { timestamps: true, toJSON: jsonOptions }
);

export type AppointmentDocumentAttributes = InferSchemaType<typeof appointmentDocumentSchema>;
export const AppointmentDocument = model('AppointmentDocument', appointmentDocumentSchema);
