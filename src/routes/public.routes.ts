import { Router } from 'express';
import * as publicController from '../controllers/public.controller.js';
import { uploadSingleFile } from '../middleware/upload.middleware.js';

// Rutas sin autenticación: las usa el paciente desde el enlace que comparte el profesional.
export const publicRouter = Router();

publicRouter.get('/professionals/:slug', publicController.getProfessional);
publicRouter.get('/professionals/:slug/slots', publicController.getSlots);
publicRouter.post('/professionals/:slug/appointments', publicController.book);
publicRouter.get('/appointments/:token', publicController.getByToken);
publicRouter.patch('/appointments/:token/cancel', publicController.cancel);
publicRouter.patch('/appointments/:token/reschedule', publicController.reschedule);
publicRouter.get('/appointments/:token/documents', publicController.listDocuments);
publicRouter.post('/appointments/:token/documents', uploadSingleFile, publicController.uploadDocument);
publicRouter.delete('/appointments/:token/documents/:documentId', publicController.deleteDocument);
