// Netlify refuses request bodies above about 4.5 MB, so larger pictures are
// shrunk in the browser. The server checks and re-encodes every file as before.
export const SEND_LIMIT = 3.5 * 1024 * 1024;
// What the server takes (src/backend/services/media.ts), checked on the shrunk file.
export const SERVER_LIMIT = 5 * 1024 * 1024;
// The server also counts pixels: a new iPhone's 24 MP photo is just above it.
const PIXEL_LIMIT = 24_000_000;
// Larger originals could exhaust the memory of a phone while they are opened.
export const ORIGINAL_LIMIT = 30 * 1024 * 1024;
// The server keeps at most 1600 px, so nothing visible is lost.
const MAX_SIDE = 2000;

export async function shrinkImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // Not a picture: let the server say so.
  }
  if (file.size <= SEND_LIMIT && bitmap.width * bitmap.height <= PIXEL_LIMIT) {
    bitmap.close();
    return file;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  const draw = () =>
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const encode = (type: string) =>
    new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85));
  draw();
  let blob = await encode("image/webp");
  // A browser that cannot write WebP answers with PNG, which stays large.
  if (blob?.type !== "image/webp") {
    context.fillStyle = "#fff"; // JPEG has no transparency.
    context.fillRect(0, 0, canvas.width, canvas.height);
    draw();
    blob = await encode("image/jpeg");
  }
  bitmap.close();
  if (!blob) return file;
  return new File([blob], file.name, { type: blob.type });
}

export function uploadError(status: number, message?: string) {
  if (message) return message;
  if (status === 413) return "Ảnh quá lớn so với giới hạn của máy chủ.";
  return `Máy chủ trả lỗi ${status}.`;
}
