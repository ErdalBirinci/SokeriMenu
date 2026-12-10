/** Image input helpers. Everything runs locally in the browser. */

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

export function validateImageFile(file: File): string | null {
  if (file.size > MAX_IMAGE_BYTES) return 'This image is larger than 15 MB. Use a smaller photo.';
  if (file.type && !ACCEPTED.includes(file.type.toLowerCase())) {
    return 'Unsupported image format. Use JPEG, PNG, WebP or HEIC.';
  }
  return null;
}

function loadImageElement(source: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(source);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('The image could not be read.'));
    };
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The image could not be converted.'))),
      type,
      quality,
    );
  });
}

/** Downscale and compress a photo before OCR or upload. Keeps aspect ratio. */
export async function compressImage(file: Blob, maxDimension = 1800, quality = 0.85): Promise<Blob> {
  const image = await loadImageElement(file);
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available in this browser.');
  context.drawImage(image, 0, 0, width, height);
  return canvasToBlob(canvas, 'image/jpeg', quality);
}

export async function rotateImage(source: Blob, degrees: 90 | 180 | 270): Promise<Blob> {
  const image = await loadImageElement(source);
  const radians = (degrees * Math.PI) / 180;
  const swapped = degrees === 90 || degrees === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swapped ? image.height : image.width;
  canvas.height = swapped ? image.width : image.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available in this browser.');
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(radians);
  context.drawImage(image, -image.width / 2, -image.height / 2);
  return canvasToBlob(canvas);
}

interface CropRect {
  /** Fractions of the source image, 0..1. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function cropImage(source: Blob, rect: CropRect): Promise<Blob> {
  const image = await loadImageElement(source);
  const x = Math.max(0, Math.min(1, rect.x)) * image.width;
  const y = Math.max(0, Math.min(1, rect.y)) * image.height;
  const width = Math.max(0.05, Math.min(1 - rect.x, rect.width)) * image.width;
  const height = Math.max(0.05, Math.min(1 - rect.y, rect.height)) * image.height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available in this browser.');
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas);
}

function blobToDataUrl(source: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(source);
  });
}

export async function downscaleForAi(source: Blob, maxDimension = 1400): Promise<string> {
  const compressed = await compressImage(source, maxDimension, 0.8);
  return blobToDataUrl(compressed);
}
