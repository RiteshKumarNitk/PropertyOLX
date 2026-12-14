import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { db } from "./db";
import { HttpError } from "./http";

export const localMediaDir = ".local-uploads";
export const localMediaName = /^[0-9a-f]{32}\.webp$/;
/** Local disk storage is a demo-only fallback; it is refused in a real production deployment. */
export function localUploadsEnabled() {
  return process.env.LOCAL_UPLOADS === "true" && (process.env.NODE_ENV !== "production" || process.env.NIVARA_ENV === "demo");
}

/** Reads a request body but stops as soon as it exceeds the limit, even without a Content-Length header. */
export async function readLimited(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) { await reader.cancel().catch(() => null); throw new HttpError(413,"Upload a photo under 4 MB"); }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

export async function uploadImage(request: Request, userId: string) {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  const cloud = !!(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET);
  if (!cloud && !localUploadsEnabled()) throw new HttpError(503,"Photo storage has not been configured");
  const size = Number(request.headers.get("content-length"));
  if (size > 4_400_000) throw new HttpError(413,"Upload a photo under 4 MB");
  const raw = await readLimited(request, 4_400_000);
  let file: FormDataEntryValue | null;
  try { file = (await new Response(raw, { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData()).get("image"); }
  catch { throw new HttpError(422,"Select an image file"); }
  if (!(file instanceof File) || file.size > 4_194_304) throw new HttpError(422,"Select an image under 4 MB");
  let image: Buffer;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 36_000_000 });
    const meta = await source.metadata();
    if (!meta.format || !["jpeg","png","webp"].includes(meta.format)) throw new Error("format");
    image = await source.rotate().resize(1800, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch { throw new HttpError(422,"Upload a valid JPEG, PNG or WebP image"); }
  if (!cloud) {
    const { mkdir, writeFile } = await import("node:fs/promises");
    const name = crypto.randomUUID().replaceAll("-","") + ".webp";
    await mkdir(localMediaDir, { recursive: true });
    await writeFile(localMediaDir + "/" + name, image);
    return db.upload.create({ data: { url: "/api/v1/media/" + name, publicId: "local/" + name, userId } });
  }
  cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET, secure: true });
  const result = await new Promise<{secure_url:string; public_id:string}>((resolve, reject) => {
    cloudinary.uploader.upload_stream({ folder: "nivara", resource_type: "image" }, (error, uploaded) => {
      if (error || !uploaded) reject(error ?? Error("Upload failed"));
      else resolve(uploaded);
    }).end(image);
  });
  try { return await db.upload.create({ data: { url: result.secure_url, publicId: result.public_id, userId } }); }
  catch (error) { await cloudinary.uploader.destroy(result.public_id).catch(() => null); throw error; }
}

export async function notify(userId: string, title: string, body: string) {
  const credentials = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!credentials) return;
  try {
    const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(credentials)) });
    const devices = await db.device.findMany({ where: { userId }, take: 100 });
    if (!devices.length) return;
    const result = await getMessaging(app).sendEachForMulticast({ fids: devices.map(d => d.token), notification: { title, body } });
    const invalid = devices.filter((_,i) => result.responses[i].error?.code === "messaging/installation-id-not-registered");
    if (invalid.length) await db.device.deleteMany({ where: { userId, token: { in: invalid.map(d => d.token) } } });
  } catch { console.error("Firebase notification delivery failed"); }
}
