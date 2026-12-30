// Gets a visitor's photo ready in their own browser: checked, shrunk and re-saved as a small JPEG. Re-saving drops everything
// a phone hides in a photo, its location included, before anything leaves the device.
export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 25 * 1024 * 1024, LONG_SIDE = 1280;
export type PhotoProblem = "type" | "size" | "unreadable";

export async function preparePhoto(file: File): Promise<{ photo: string } | { problem: PhotoProblem }> {
  if (!PHOTO_TYPES.split(",").includes(file.type)) return { problem: "type" };
  if (file.size > MAX_BYTES) return { problem: "size" };
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const shrink = Math.min(1, LONG_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * shrink)); canvas.height = Math.max(1, Math.round(picture.height * shrink));
    const pen = canvas.getContext("2d");
    if (!pen) return { problem: "unreadable" };
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height); // a see-through PNG would turn black
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const photo = canvas.toDataURL("image/jpeg", 0.85);
    return photo.startsWith("data:image/jpeg;base64,") ? { photo } : { problem: "unreadable" };
  } catch { return { problem: "unreadable" }; }
}
