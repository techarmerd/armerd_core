import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { config } from './config.js';
import { HttpError } from './http.js';

// Where uploaded files (product photos) are kept. "local" writes to server/uploads and is for development and
// single-machine setups. "s3" uses any S3-compatible bucket (AWS S3 in Mumbai, Cloudflare R2, MinIO) so files
// survive redeploys and can sit behind a CDN. The database stores the returned URL, whichever driver made it.
export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
const { driver, bucket, region, endpoint, publicUrl } = config.storage;

let s3;
const client = () => (s3 ||= new S3Client({ region, ...(endpoint && { endpoint, forcePathStyle: true }) }));

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export async function putFile(key, buf, ext) {
  if (driver === 's3') {
    await client().send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: buf, ContentType: TYPES[ext] || 'application/octet-stream', CacheControl: 'public, max-age=31536000, immutable' }));
    return `${publicUrl}/${key}`;
  }
  if (process.env.VERCEL) throw new HttpError(503, 'Photo uploads need a storage bucket on this host. Ask Armerd to set STORAGE=s3.');
  const file = path.join(UPLOAD_DIR, key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return `/uploads/${key}`;
}

// Takes the URL that putFile returned.
export async function removeFile(url) {
  try {
    if (driver === 's3' && publicUrl && url.startsWith(publicUrl + '/')) {
      await client().send(new DeleteObjectCommand({ Bucket: bucket, Key: url.slice(publicUrl.length + 1) }));
    } else if (url.startsWith('/uploads/')) {
      fs.unlinkSync(path.join(UPLOAD_DIR, url.slice('/uploads/'.length)));
    }
  } catch { /* already gone */ }
}
