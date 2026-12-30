// A reader's own product photo for the Want List. It never leaves the device: the photo is shrunk in the
// browser to a small JPEG and kept as a data URL beside the item in device storage (ml-wishlist).

/** Longest side of a stored photo, in pixels: enough for the Want List's cards, small enough for device storage. */
export const PHOTO_MAX = 720;
/** Largest photo file a reader can pick, before shrinking. */
export const PHOTO_FILE_MAX = 20 * 1024 * 1024;
/** Largest stored photo (the data URL's length). Device storage holds about 5 MB for the whole list. */
export const PHOTO_STORED_MAX = 400_000;

/** A photo's size scaled down so its longest side is at most `max`, keeping its shape; never scaled up. */
export function fitWithin(width: number, height: number, max = PHOTO_MAX) {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Whether an image URL is one the reader uploaded (kept on the device) rather than a shop's photo. */
export const isUploadedPhoto = (src: string | undefined) => Boolean(src?.startsWith('data:image/'));

/** A picked file → a stored-size JPEG data URL. Rejects with a reader-facing message. */
export async function shrinkPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a photo (JPEG, PNG, WebP or HEIC).');
  if (file.size > PHOTO_FILE_MAX) throw new Error('That photo is over 20 MB. Choose a smaller one.');
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error('That photo could not be opened. Try a JPEG or PNG.'); }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not prepare the photo.');
  context.fillStyle = '#FAF9F6'; // transparent PNGs sit on chalk rather than turning black as JPEGs
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of [0.82, 0.7, 0.55]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= PHOTO_STORED_MAX) return url;
  }
  throw new Error('That photo is too detailed to keep on this device. Try a simpler shot.');
}
