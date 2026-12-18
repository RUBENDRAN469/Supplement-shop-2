const SHOPIFY_CDN_HOST = 'cdn.shopify.com';
const CLOUDINARY_HOST = 'res.cloudinary.com';
const MAX_TRACKED_URLS = 500;

export const IMAGE_PRESETS = Object.freeze({
  thumb: {
    defaultWidth: 240,
    widths: [160, 240, 320],
    sizes: '(max-width: 640px) 64px, 96px',
  },
  card: {
    defaultWidth: 480,
    widths: [240, 360, 480, 640],
    sizes: '(max-width: 640px) 46vw, (max-width: 1024px) 31vw, 280px',
  },
  hero: {
    defaultWidth: 480,
    widths: [240, 360, 480, 640],
    sizes: '(max-width: 640px) 44vw, 280px',
  },
  gallery: {
    defaultWidth: 800,
    widths: [480, 640, 800, 1000],
    sizes: '(max-width: 1024px) 92vw, 560px',
  },
  lightbox: {
    defaultWidth: 1200,
    widths: [640, 960, 1200],
    sizes: '90vw',
  },
});

const loadedUrls = new Set();
const permanentlyFailedUrls = new Set();
const failedImageLogs = [];

function trimSetIfNeeded(set) {
  if (set.size >= MAX_TRACKED_URLS) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
}

export function normalizeCanonicalImageUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    parsed.searchParams.delete('_r');
    return parsed.toString();
  } catch {
    return '';
  }
}

export function isShopifyCdnUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === SHOPIFY_CDN_HOST || parsed.hostname.endsWith('.shopifycdn.net');
  } catch {
    return false;
  }
}

export function isCloudinaryUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.hostname === CLOUDINARY_HOST && parsed.pathname.includes('/image/upload/')
    );
  } catch {
    return false;
  }
}

export function buildOptimizedImageUrl(
  rawUrl,
  targetWidth = 480,
  { retryAttempt = 0, bypassTransform = false } = {}
) {
  const canonical = normalizeCanonicalImageUrl(rawUrl);
  if (!canonical) return '';
  if (canonical.startsWith('data:') || canonical.startsWith('blob:') || canonical.startsWith('/')) {
    return canonical;
  }

  try {
    const parsed = new URL(canonical);

    if (!bypassTransform) {
      if (isShopifyCdnUrl(canonical) && targetWidth > 0) {
        parsed.searchParams.set('width', String(targetWidth));
      } else if (isCloudinaryUrl(canonical) && targetWidth > 0) {
        const marker = '/image/upload/';
        const idx = parsed.pathname.indexOf(marker);
        if (idx !== -1) {
          const tail = parsed.pathname.slice(idx + marker.length);
          if (!tail.startsWith('f_auto')) {
            parsed.pathname = `${parsed.pathname.slice(0, idx + marker.length)}f_auto,q_auto,w_${targetWidth},c_limit/${tail}`;
          }
        }
      }
    }

    if (retryAttempt > 0) {
      parsed.searchParams.set('_r', String(retryAttempt));
    }

    return parsed.toString();
  } catch {
    return canonical;
  }
}

export function buildImageSrcSet(
  rawUrl,
  presetKey = 'card',
  { retryAttempt = 0, bypassTransform = false } = {}
) {
  if (bypassTransform) return undefined;
  const canonical = normalizeCanonicalImageUrl(rawUrl);
  if (!canonical || (!isShopifyCdnUrl(canonical) && !isCloudinaryUrl(canonical))) {
    return undefined;
  }

  const preset = IMAGE_PRESETS[presetKey] || IMAGE_PRESETS.card;
  return preset.widths
    .map((w) => `${buildOptimizedImageUrl(canonical, w, { retryAttempt })} ${w}w`)
    .join(', ');
}

export function isImageKnownLoaded(rawUrl) {
  const canonical = normalizeCanonicalImageUrl(rawUrl);
  return Boolean(canonical && loadedUrls.has(canonical));
}

export function markImageLoaded(rawUrl) {
  const canonical = normalizeCanonicalImageUrl(rawUrl);
  if (!canonical) return;
  permanentlyFailedUrls.delete(canonical);
  trimSetIfNeeded(loadedUrls);
  loadedUrls.add(canonical);
}

export function isImagePermanentlyFailed(rawUrl) {
  const canonical = normalizeCanonicalImageUrl(rawUrl);
  return Boolean(canonical && permanentlyFailedUrls.has(canonical));
}

export function markImagePermanentlyFailed(rawUrl, reason = 'load_error') {
  const canonical = normalizeCanonicalImageUrl(rawUrl);
  if (!canonical || permanentlyFailedUrls.has(canonical)) return;

  trimSetIfNeeded(permanentlyFailedUrls);
  permanentlyFailedUrls.add(canonical);

  const entry = {
    url: canonical,
    reason,
    timestamp: new Date().toISOString(),
  };
  if (failedImageLogs.length >= 100) {
    failedImageLogs.shift();
  }
  failedImageLogs.push(entry);

  if (typeof window !== 'undefined') {
    window.__AUREA_IMAGE_ERRORS__ = failedImageLogs;
  }

  console.warn('[ProductImage] Image failed after retries:', canonical, `(${reason})`);
}

export function getFailedImageLogs() {
  return [...failedImageLogs];
}
