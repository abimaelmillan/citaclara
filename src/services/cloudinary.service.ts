import { createHash, randomUUID } from 'node:crypto';
import { env } from '../config/env.js';

// Cliente mínimo de la API REST de Cloudinary (subida firmada y borrado) usando fetch.

export function isCloudinaryConfigured(): boolean {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
}

export interface UploadedFile {
  url: string;
  publicId: string;
  resourceType: 'image' | 'raw';
}

// Firma de Cloudinary: parámetros ordenados alfabéticamente + API secret, con SHA-1.
function sign(params: Record<string, string>): string {
  const payload = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
  return createHash('sha1').update(payload + env.cloudinary.apiSecret).digest('hex');
}

async function cloudinaryRequest(path: string, form: FormData): Promise<Record<string, unknown>> {
  const response = await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/${path}`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(20000)
  });
  const body = (await response.json()) as Record<string, unknown>;
  if (!response.ok) {
    const message = (body.error as { message?: string } | undefined)?.message ?? `Cloudinary respondió ${response.status}`;
    throw new Error(message);
  }
  return body;
}

// Los PDF se suben como "raw" para que se puedan descargar tal cual; las imágenes como "image".
export async function uploadFile(buffer: Buffer, mimeType: string, folder: string): Promise<UploadedFile> {
  const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image';
  const params: Record<string, string> = {
    folder,
    public_id: resourceType === 'raw' ? `${randomUUID()}.pdf` : randomUUID(),
    timestamp: String(Math.floor(Date.now() / 1000))
  };
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }));
  for (const [key, value] of Object.entries(params)) form.append(key, value);
  form.append('api_key', env.cloudinary.apiKey);
  form.append('signature', sign(params));

  const body = await cloudinaryRequest(`${resourceType}/upload`, form);
  return { url: String(body.secure_url), publicId: String(body.public_id), resourceType };
}

export async function deleteFile(publicId: string, resourceType: 'image' | 'raw'): Promise<void> {
  const params = { public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  const form = new FormData();
  for (const [key, value] of Object.entries(params)) form.append(key, value);
  form.append('api_key', env.cloudinary.apiKey);
  form.append('signature', sign(params));
  await cloudinaryRequest(`${resourceType}/destroy`, form);
}
