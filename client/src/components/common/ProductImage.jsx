import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Package } from 'lucide-react';
import { cn } from '@/utils/cn';
import {
  buildImageSrcSet,
  buildOptimizedImageUrl,
  IMAGE_PRESETS,
  isImageKnownLoaded,
  isImagePermanentlyFailed,
  markImageLoaded,
  markImagePermanentlyFailed,
  normalizeCanonicalImageUrl,
} from '@/utils/imageUtils';

const MAX_RETRIES = 2;
const RETRY_DELAYS_MS = [600, 1400];
const STALL_TIMEOUT_MS = 12000;

function BrandedImageFallback({ alt, compact }) {
  if (compact) {
    return (
      <div
        role="img"
        aria-label={alt || 'Supplement product image unavailable'}
        className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-center"
      >
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-accent-yellowLight border border-accent-yellowSoft text-ink-primary">
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={alt || 'Supplement product image unavailable'}
      className="flex flex-col items-center justify-center gap-2 px-3 text-center"
    >
      <div className="relative inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-yellowSoft bg-accent-yellowLight text-ink-primary shadow-sm">
        <Package className="h-6 w-6" aria-hidden="true" />
        <span className="absolute -bottom-1 -right-1 rounded-md bg-surface-dark px-1 py-0.5 font-heading text-[8px] font-bold tracking-wider text-accent-yellow">
          AN
        </span>
      </div>
      <span className="max-w-[160px] text-[11px] font-semibold leading-tight text-ink-secondary line-clamp-2">
        {alt || 'Image unavailable'}
      </span>
    </div>
  );
}

function ProductImageInner({
  canonicalSrc,
  alt,
  className,
  imgClassName,
  aspectRatio = 'aspect-square',
  tone = 'white',
  loading = 'lazy',
  preset = 'card',
  sizes,
  fetchPriority,
  compact = false,
  showFrame = true,
  showPlaceholderBadge = false,
  isPlaceholder = false,
  width = 800,
  height = 800,
  onFinalError,
}) {
  const initiallyFailed = !canonicalSrc || isImagePermanentlyFailed(canonicalSrc);
  const initiallyLoaded = !initiallyFailed && isImageKnownLoaded(canonicalSrc);

  const [loaded, setLoaded] = useState(initiallyLoaded);
  const [hasError, setHasError] = useState(initiallyFailed);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [isNearViewport, setIsNearViewport] = useState(loading === 'eager');

  const containerRef = useRef(null);
  const imgRef = useRef(null);
  const retryTimerRef = useRef(null);
  const attemptLockRef = useRef(-1);

  const presetConfig = IMAGE_PRESETS[preset] || IMAGE_PRESETS.card;
  const resolvedSizes = sizes || presetConfig.sizes;
  const bypassTransform = retryAttempt >= MAX_RETRIES;

  const resolvedSrc = useMemo(() => {
    if (!canonicalSrc || hasError) return '';
    return buildOptimizedImageUrl(canonicalSrc, presetConfig.defaultWidth, {
      retryAttempt,
      bypassTransform,
    });
  }, [canonicalSrc, hasError, presetConfig.defaultWidth, retryAttempt, bypassTransform]);

  const resolvedSrcSet = useMemo(() => {
    if (!canonicalSrc || hasError) return undefined;
    return buildImageSrcSet(canonicalSrc, preset, {
      retryAttempt,
      bypassTransform,
    });
  }, [canonicalSrc, hasError, preset, retryAttempt, bypassTransform]);

  const triggerRetryOrFail = useCallback(
    (reason = 'network_error') => {
      if (!canonicalSrc || hasError) return;
      if (attemptLockRef.current === retryAttempt) return;
      attemptLockRef.current = retryAttempt;

      if (retryAttempt < MAX_RETRIES) {
        const delayMs = RETRY_DELAYS_MS[retryAttempt] ?? 1200;
        setRetrying(true);
        if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = window.setTimeout(() => {
          setRetrying(false);
          setLoaded(false);
          setRetryAttempt((prev) => prev + 1);
        }, delayMs);
      } else {
        markImagePermanentlyFailed(canonicalSrc, reason);
        setHasError(true);
        setLoaded(true);
        onFinalError?.(canonicalSrc, reason);
      }
    },
    [canonicalSrc, hasError, retryAttempt, onFinalError]
  );

  // Clean up pending retry timers on unmount
  useEffect(() => {
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  // Apply native fetchpriority attribute cleanly without React 18 unknown-prop warning
  useEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl) return;
    if (fetchPriority) {
      imgEl.setAttribute('fetchpriority', fetchPriority);
    } else {
      imgEl.removeAttribute('fetchpriority');
    }
  }, [fetchPriority, resolvedSrc]);

  // Synchronously resolve cached/already-complete images so they never get stuck in skeleton state
  useLayoutEffect(() => {
    if (hasError || retrying) return;
    const imgEl = imgRef.current;
    if (!imgEl || !imgEl.complete) return;

    if (imgEl.naturalWidth > 0) {
      markImageLoaded(canonicalSrc);
      setLoaded(true);
    } else if (resolvedSrc) {
      triggerRetryOrFail('complete_zero_natural_width');
    }
  }, [canonicalSrc, resolvedSrc, hasError, retrying, triggerRetryOrFail]);

  // Track viewport proximity for lazy images so stall timers only guard visible/active loads
  useEffect(() => {
    if (loading === 'eager' || hasError || loaded) {
      setIsNearViewport(true);
      return undefined;
    }

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [loading, hasError, loaded]);

  // Prevent infinite loading skeleton if an image stalls silently
  useEffect(() => {
    if (!isNearViewport || loaded || hasError || retrying || !resolvedSrc) {
      return undefined;
    }
    const stallTimer = window.setTimeout(() => {
      triggerRetryOrFail('load_timeout');
    }, STALL_TIMEOUT_MS);

    return () => window.clearTimeout(stallTimer);
  }, [isNearViewport, loaded, hasError, retrying, resolvedSrc, retryAttempt, triggerRetryOrFail]);

  const handleLoad = () => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    markImageLoaded(canonicalSrc);
    setRetrying(false);
    setLoaded(true);
  };

  const handleError = () => {
    triggerRetryOrFail('img_error_event');
  };

  const showFallback = !canonicalSrc || hasError;

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative flex items-center justify-center overflow-hidden select-none',
        showFrame && 'rounded-xl border border-line p-3',
        showFrame && (tone === 'light' ? 'bg-surface-secondary' : 'bg-surface-primary'),
        aspectRatio,
        className
      )}
    >
      {!showFallback && !loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-surface-secondary via-[#ECECEC] to-surface-secondary"
        />
      )}

      {showFallback ? (
        <BrandedImageFallback alt={alt} compact={compact} />
      ) : (
        <img
          ref={imgRef}
          src={resolvedSrc}
          srcSet={resolvedSrcSet}
          sizes={resolvedSrcSet ? resolvedSizes : undefined}
          alt={alt || 'Supplement product photograph'}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            'max-h-full max-w-full object-contain transition-opacity duration-200',
            loaded && !retrying ? 'opacity-100' : 'opacity-0',
            imgClassName
          )}
        />
      )}

      {showPlaceholderBadge && isPlaceholder && !showFallback && !compact && (
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full border border-line bg-surface-primary/95 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
          Placeholder Image
        </span>
      )}
    </div>
  );
}

export default function ProductImage({ src, ...props }) {
  const canonicalSrc = normalizeCanonicalImageUrl(src);
  return <ProductImageInner key={canonicalSrc || 'empty'} canonicalSrc={canonicalSrc} {...props} />;
}
