// Variables para las pruebas: se definen antes de cargar la app para que dotenv no las reemplace.
// Google, Cloudinary y el correo quedan sin configurar, así las pruebas nunca llaman servicios externos.
Object.assign(process.env, {
  NODE_ENV: 'test',
  MONGO_URI: 'mongodb://127.0.0.1:1/no-se-usa',
  JWT_SECRET: 'test-secret-para-jest',
  APP_URL: 'http://localhost:4000',
  DEFAULT_TIMEZONE: 'America/Mexico_City',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  CLOUDINARY_CLOUD_NAME: '',
  CLOUDINARY_API_KEY: '',
  CLOUDINARY_API_SECRET: '',
  SMTP_HOST: '',
  SMTP_USER: '',
  SMTP_PASS: '',
  MAIL_FROM: ''
});
