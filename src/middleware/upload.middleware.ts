import multer from 'multer';
import { AppError } from '../utils/app-error.js';

export const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

// El archivo se recibe en memoria y se envía directo a Cloudinary: no se guarda en el disco del servidor.
export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) callback(null, true);
    else callback(new AppError(400, 'INVALID_FILE_TYPE', 'Solo se permiten archivos PDF, JPG o PNG'));
  }
}).single('file');
