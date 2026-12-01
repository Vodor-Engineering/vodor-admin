// Longest side of a stored photo: sharp on a retina screen at 800px wide.
const maxSide = 1600;

// Any photo the browser can show (JPG, PNG, GIF, AVIF, WebP, HEIC in Safari) as a
// WebP no bigger than maxSide. libwebp from Squoosh (WebAssembly) encodes it:
// Safari's canvas can't make WebP, it quietly hands back a PNG.
export async function toWebp(file: Blob): Promise<Blob> {
  const photo = await createImageBitmap(file); // also stands phone photos upright (EXIF)
  const scale = Math.min(1, maxSide / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();

  const { default: encode } = await import("@jsquash/webp/encode"); // ~300 KB, loaded on first use
  const webp = await encode(ctx.getImageData(0, 0, canvas.width, canvas.height), { quality: 80 });
  return new Blob([webp], { type: "image/webp" });
}
