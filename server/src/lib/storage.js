import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { config } from './config.js';
import { prisma } from './db.js';
import { badRequest, HttpError } from './http.js';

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

const sniffImage = (buf) => (
  buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff ? 'jpg'
    : buf.length > 12 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png'
    : buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP' ? 'webp'
    : null
);

/**
 * Validates a base64 image data URL (JPEG/PNG/WebP, <= 3 MB) and stores it.
 */
export async function putDataUrlImage(folder, dataUrl) {
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw badRequest('Upload a JPEG, PNG or WebP image.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > 3 * 1024 * 1024) throw badRequest('That image is over 3 MB. Try a smaller one.');
  const ext = sniffImage(buf);
  if (!ext) throw badRequest('That file isn’t a valid JPEG, PNG or WebP image.');
  return putFile(`${folder}/${crypto.randomBytes(12).toString('hex')}.${ext}`, buf, ext);
}

/**
 * Uploads and sets the club's UPI QR scanner image, deleting any previous one.
 */
export async function saveClubUpiQr(club, dataUrl) {
  const url = await putDataUrlImage(`${club.id}/upi`, dataUrl);
  const updated = await prisma.club.update({ where: { id: club.id }, data: { upiQrUrl: url } });
  if (club.upiQrUrl && club.upiQrUrl !== url) await removeFile(club.upiQrUrl);
  return updated;
}

/**
 * Clears the club's UPI QR scanner image and deletes the stored file.
 */
export async function deleteClubUpiQr(club) {
  const updated = await prisma.club.update({ where: { id: club.id }, data: { upiQrUrl: null } });
  if (club.upiQrUrl) await removeFile(club.upiQrUrl);
  return updated;
}

/**
 * Uploads and sets a venue's UPI QR scanner image, deleting any previous one.
 */
export async function saveVenueUpiQr(venue, dataUrl) {
  const url = await putDataUrlImage(`${venue.clubId}/venues/${venue.id}/upi`, dataUrl);
  const updated = await prisma.venue.update({ where: { id: venue.id }, data: { upiQrUrl: url } });
  if (venue.upiQrUrl && venue.upiQrUrl !== url) await removeFile(venue.upiQrUrl);
  return updated;
}

/**
 * Clears a venue's UPI QR scanner image and deletes the stored file.
 */
export async function deleteVenueUpiQr(venue) {
  const updated = await prisma.venue.update({ where: { id: venue.id }, data: { upiQrUrl: null } });
  if (venue.upiQrUrl) await removeFile(venue.upiQrUrl);
  return updated;
}
