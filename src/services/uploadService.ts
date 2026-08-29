/**
 * Image upload service using ImgBB via secure server proxy (/api/upload).
 */

export interface UploadResult {
  url: string;
  width?: number;
  height?: number;
  size?: number;
  title?: string;
}

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/jpg',
  'image/bmp',
];

const MAX_FILE_SIZE_BYTES = 16 * 1024 * 1024; // 16 MB limit

/**
 * Validates an image file before upload.
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'Dosya seçilmedi.' };
  }

  // Check MIME type
  const isImage = file.type.startsWith('image/') || ALLOWED_MIME_TYPES.includes(file.type.toLowerCase());
  if (!isImage) {
    return {
      valid: false,
      error: 'Desteklenmeyen dosya türü. Lütfen geçerli bir görsel dosyası seçin (JPG, PNG, WEBP, GIF).',
    };
  }

  // Check file size
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const sizeInMB = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Fotoğraf boyutu çok büyük (${sizeInMB} MB). En fazla 16 MB yüklenebilir.`,
    };
  }

  return { valid: true };
}

/**
 * Converts a file to base64 string.
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Dosya okunamadı.'));
      }
    };
    reader.onerror = () => reject(new Error('Dosya okunurken bir hata oluştu.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an image file to ImgBB via the secure server proxy endpoint.
 */
export async function uploadImageToImgBB(
  file: File,
  onProgress?: (status: string) => void
): Promise<UploadResult> {
  // 1. Client-side validation
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Geçersiz dosya.');
  }

  if (onProgress) onProgress('Fotoğraf işleniyor...');

  // 2. Read base64
  const base64Data = await fileToBase64(file);

  if (onProgress) onProgress('Fotoğraf yükleniyor...');

  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image: base64Data,
        name: file.name ? file.name.replace(/\.[^/.]+$/, '') : 'grodchat_image',
      }),
    });

    const data = await response.json();

    if (!response.ok || !data || !data.success) {
      const errMsg = data?.error || 'Fotoğraf yüklenemedi.';
      throw new Error(errMsg);
    }

    if (!data.url) {
      throw new Error('Fotoğraf yüklendi ancak geçerli bir URL alınamadı.');
    }

    return {
      url: data.url,
      width: data.width,
      height: data.height,
      size: data.size,
      title: data.title,
    };
  } catch (err: any) {
    console.error('uploadImageToImgBB error:', err);
    throw new Error(err.message || 'Fotoğraf yüklenemedi. Lütfen internet bağlantınızı kontrol edin.');
  }
}

/**
 * Uploads an audio Blob to the server voice upload endpoint.
 */
export async function uploadAudioBlob(blob: Blob): Promise<{ url: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64Data = reader.result as string;
        let ext = 'webm';
        if (blob.type.includes('mp4') || blob.type.includes('m4a')) ext = 'mp4';
        else if (blob.type.includes('ogg')) ext = 'ogg';
        else if (blob.type.includes('wav')) ext = 'wav';

        const response = await fetch('/api/audio/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            audio: base64Data,
            ext,
            mimeType: blob.type || `audio/${ext}`,
          }),
        });

        const data = await response.json();
        if (!response.ok || !data || !data.success || !data.url) {
          throw new Error(data?.error || 'Ses kaydı sunucuya yüklenemedi.');
        }

        resolve({ url: data.url });
      } catch (err: any) {
        console.error('uploadAudioBlob error:', err);
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Ses kaydı okunamadı.'));
    reader.readAsDataURL(blob);
  });
}

