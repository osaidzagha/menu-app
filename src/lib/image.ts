// Client-side only: shrink a photo before upload (default max 1000px, WebP).
export async function compressImage(file: File, maxSide = 1000): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.82));
  if (!blob) return file;
  return new File([blob], "photo.webp", { type: "image/webp" });
}
