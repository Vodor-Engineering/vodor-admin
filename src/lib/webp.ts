import type { QueryClient } from "@tanstack/react-query";
import { ApiError, siteQuery, type Watermark } from "@/lib/api";

// Longest side of a stored photo: sharp on a retina screen at 800px wide.
const maxSide = 1600;

// Any photo the browser can show (JPG, PNG, GIF, AVIF, WebP, HEIC in Safari) as a
// WebP no bigger than maxSide. libwebp from Squoosh (WebAssembly) encodes it:
// Safari's canvas can't make WebP, it quietly hands back a PNG. mark stamps the watermark on it.
export async function toWebp(file: Blob, mark?: Mark): Promise<Blob> {
  const photo = await createImageBitmap(file); // also stands phone photos upright (EXIF)
  const scale = Math.min(1, maxSide / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  if (mark) stamp(ctx, mark);

  const { default: encode } = await import("@jsquash/webp/encode"); // ~300 KB, loaded on first use
  const webp = await encode(ctx.getImageData(0, 0, canvas.width, canvas.height), { quality: 80 });
  return new Blob([webp], { type: "image/webp" });
}

// A watermark ready to stamp: the settings and the logo, loaded.
export type Mark = Watermark & { image: ImageBitmap };

// Loads a watermark logo, the Vodor one when url is empty. Fetched, not drawn from an <img>: a
// logo from the media bucket would otherwise make the canvas unreadable (cross-origin).
export async function loadLogo(url: string): Promise<ImageBitmap> {
  const res = await fetch(url || "/img/vodor-logo.webp");
  const image = res.ok ? await createImageBitmap(await res.blob()).catch(() => null) : null;
  if (!image) throw new ApiError(0, "watermark_logo", "Can't load the watermark's logo. Try again, or choose another on the Watermark page.");
  return image;
}

// The watermark as saved right now, not a minute-old copy: the admin may have just changed it.
// Nothing when it's off.
export async function currentMark(queryClient: QueryClient): Promise<Mark | undefined> {
  const { watermark } = await queryClient.fetchQuery({ ...siteQuery, staleTime: 0 });
  return watermark.on ? { ...watermark, image: await loadLogo(watermark.logo) } : undefined;
}

// The logo, faded, where the admin chose in the part of the photo the shop shows: it crops every
// product photo to the middle 3:4 (portrait), so a corner of a square or wide photo would be cut off.
export function stamp(ctx: CanvasRenderingContext2D, mark: Mark) {
  const { width, height } = ctx.canvas;
  const shownW = Math.min(width, (height * 3) / 4);
  const shownH = Math.min(height, (width * 4) / 3);
  const w = (shownW * mark.size) / 100;
  const h = (w * mark.image.height) / mark.image.width;
  const margin = shownW / 25;
  const [col, row] = mark.position === "center" ? ["center", "center"] : mark.position.split("-").reverse();
  const x = { left: (width - shownW) / 2 + margin, center: (width - w) / 2, right: (width + shownW) / 2 - w - margin }[col]!;
  const y = { top: (height - shownH) / 2 + margin, center: (height - h) / 2, bottom: (height + shownH) / 2 - h - margin }[row]!;
  ctx.save();
  ctx.globalAlpha = mark.opacity / 100;
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)"; // so a white logo still shows on a white photo
  ctx.shadowBlur = w / 30;
  ctx.drawImage(mark.image, x, y, w, h);
  ctx.restore();
}
