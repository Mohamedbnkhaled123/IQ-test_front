const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface CompressImageOptions {
  maxDimension?: number;
  maxBytes?: number;
  initialQuality?: number;
  preferType?: 'image/jpeg' | 'image/webp';
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر قراءة ملف الصورة، تأكد من صلاحية الملف'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function replaceExtension(filename: string, mimeType: string): string {
  const ext = mimeType === 'image/webp' ? '.webp' : '.jpg';
  const base = filename.replace(/\.[^.]+$/, '') || 'upload';
  return `${base}${ext}`;
}

export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<File> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة. المسموح: JPG, PNG, WEBP فقط');
  }

  const maxDimension = options.maxDimension ?? 1600;
  const maxBytes = options.maxBytes ?? 1.5 * 1024 * 1024;
  const initialQuality = options.initialQuality ?? 0.84;
  const targetMime = options.preferType ?? 'image/jpeg';

  const img = await loadImageElement(file);
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  if (scale === 1 && file.size <= Math.min(maxBytes, 250 * 1024)) {
    return file;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (file.size <= maxBytes) return file;
    throw new Error('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر');
  }

  if (targetMime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  const qualities = [initialQuality, 0.72, 0.6, 0.48, 0.36];
  let bestBlob: Blob | null = null;
  for (const quality of qualities) {
    const blob = await canvasToBlob(canvas, targetMime, quality);
    if (!blob) break;
    bestBlob = blob;
    if (blob.size <= maxBytes) break;
  }

  if (!bestBlob) {
    if (file.size <= maxBytes) return file;
    throw new Error('تعذر ضغط الصورة، يرجى اختيار صورة أصغر');
  }

  if (bestBlob.size > maxBytes) {
    throw new Error('حجم الصورة لا يزال كبيراً بعد الضغط، يرجى اختيار صورة أصغر');
  }

  if (scale === 1 && bestBlob.size >= file.size && file.size <= maxBytes) {
    return file;
  }

  return new File([bestBlob], replaceExtension(file.name, bestBlob.type || targetMime), {
    type: bestBlob.type || targetMime,
    lastModified: Date.now()
  });
}
