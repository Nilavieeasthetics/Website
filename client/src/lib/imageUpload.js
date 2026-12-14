const IMAGE_NAME = /\.(svg|png|jpe?g|webp|gif|avif|ico)$/i;

export const isImageFile = (file) =>
  Boolean(file) && (String(file.type).startsWith('image/') || IMAGE_NAME.test(file.name || ''));

export const isSvgFile = (file) =>
  Boolean(file) && (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || ''));

/**
 * Reads an uploaded/dropped image file into a compressed data URI (WebP/JPEG)
 * so uploads stay fast and well below serverless request limits.
 */
export function readCompressedImageFile(file, maxDim = 1600) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error('Could not read image file.'));
    reader.onload = () => {
      let url = String(reader.result || '');
      if (isSvgFile(file) && !url.startsWith('data:image/svg+xml')) {
        url = url.replace(/^data:[^,]*,/, 'data:image/svg+xml;base64,');
      }
      const skipCompress =
        isSvgFile(file) ||
        file.type === 'image/gif' ||
        file.type === 'image/x-icon' ||
        /\.ico$/i.test(file.name || '');

      if (skipCompress || typeof document === 'undefined') {
        resolve(url);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(url);
      img.onload = () => {
        const longest = Math.max(img.width || 0, img.height || 0);
        if (!longest || (longest <= maxDim && file.size <= 350 * 1024)) {
          resolve(url);
          return;
        }
        const scale = Math.min(1, maxDim / longest);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(url);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let compressed = canvas.toDataURL('image/webp', 0.86);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/jpeg', 0.85);
        }
        if (compressed.length > 2.0 * 1024 * 1024) {
          const stepDown = canvas.toDataURL('image/webp', 0.72);
          if (stepDown.startsWith('data:image/webp')) compressed = stepDown;
        }
        resolve(compressed.length < url.length ? compressed : url);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  });
}
