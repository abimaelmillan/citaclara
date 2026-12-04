import dotenv from 'dotenv';

// Un clon del repositorio no trae .env porque nunca se versiona. En desarrollo
// se usa .env.example como respaldo para que `npm run dev` funcione de inmediato.
// Un .env real (o las variables de la plataforma) siempre tiene prioridad.
const localEnvironment = dotenv.config({ path: '.env' });

if (localEnvironment.error && process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: '.env.example' });
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const port = Number(process.env.PORT ?? 4000);
const appUrl = process.env.APP_URL ?? `http://localhost:${port}`;

// En producción no se permite el secreto de ejemplo de .env.example.
if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET === 'replace-with-a-long-random-secret') {
  throw new Error('JWT_SECRET usa el valor de ejemplo: define un secreto propio en producción');
}

export const env = {
  port,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  mongoUri: required('MONGO_URI'),
  jwtSecret: required('JWT_SECRET'),
  jwtTtl: process.env.JWT_TTL ?? '8h',
  appUrl,
  defaultTimezone: process.env.DEFAULT_TIMEZONE ?? 'America/Mexico_City',
  // Opcionales: sin ellas la app funciona, pero el login con Google y Calendar quedan deshabilitados.
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || `${appUrl}/api/auth/google/callback`
  },
  // Opcionales: sin ellas no se pueden subir estudios del paciente.
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY ?? '',
    apiSecret: process.env.CLOUDINARY_API_SECRET ?? ''
  },
  // Opcionales: sin ellas no se envían correos (la cita se agenda igual).
  mail: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 465),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || ''
  },
  // Cuándo se revisan los recordatorios del día (formato cron, zona horaria por defecto).
  reminderCron: process.env.REMINDER_CRON ?? '0 7 * * *'
};
