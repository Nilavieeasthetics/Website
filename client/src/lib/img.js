// Serves right-sized, modern-format images.
// Cloudinary URLs get f_auto (WebP/AVIF), q_auto and a width cap; Unsplash URLs get
// their width parameter replaced. Anything else (uploads, local files) is untouched.
export function optimizeImage(url, width = 800) {
  if (!url || typeof url !== 'string') return url || '';
  if (url.startsWith('data:')) return url;

  if (url.includes('res.cloudinary.com') && url.includes('/image/upload/')) {
    const afterUpload = url.split('/image/upload/')[1] || '';
    // Already transformed (first segment is not a version like v123 or a folder)
    if (/^(f_|q_|w_|c_)/.test(afterUpload)) return url;
    return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width}/`);
  }

  if (url.includes('images.unsplash.com')) {
    try {
      const u = new URL(url);
      u.searchParams.set('w', String(width));
      u.searchParams.set('q', '75');
      u.searchParams.set('auto', 'format');
      return u.toString();
    } catch {
      return url;
    }
  }
  return url;
}

export function srcSet(url, widths = [480, 800, 1200]) {
  if (!url || url.startsWith('data:')) return undefined;
  const optimisable = url.includes('res.cloudinary.com') || url.includes('images.unsplash.com');
  if (!optimisable) return undefined;
  return widths.map((w) => `${optimizeImage(url, w)} ${w}w`).join(', ');
}
