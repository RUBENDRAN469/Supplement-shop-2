import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import ProductImage from '@/components/common/ProductImage';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

export default function ProductGallery({ images = [], productName, activeUrl, onSelectUrl }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const currentIndex = Math.max(
    0,
    images.findIndex((img) => img.url === activeUrl)
  );
  const currentImage = images[currentIndex] || images[0];

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      } else if (event.key === 'ArrowRight' && images.length > 1) {
        const nextIdx = (currentIndex + 1) % images.length;
        onSelectUrl(images[nextIdx].url);
      } else if (event.key === 'ArrowLeft' && images.length > 1) {
        const prevIdx = (currentIndex - 1 + images.length) % images.length;
        onSelectUrl(images[prevIdx].url);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, images, currentIndex, onSelectUrl]);

  const handlePrev = () => {
    if (images.length <= 1) return;
    const prevIdx = (currentIndex - 1 + images.length) % images.length;
    onSelectUrl(images[prevIdx].url);
  };

  const handleNext = () => {
    if (images.length <= 1) return;
    const nextIdx = (currentIndex + 1) % images.length;
    onSelectUrl(images[nextIdx].url);
  };

  return (
    <div>
      <div className="group relative">
        <button
          type="button"
          onClick={() => currentImage?.url && setLightboxOpen(true)}
          aria-label={`Enlarge ${currentImage?.alt || productName} image`}
          className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow rounded-xl"
        >
          <ProductImage
            src={currentImage?.url}
            alt={currentImage?.alt || productName}
            isPlaceholder={currentImage?.isPlaceholder}
            showPlaceholderBadge
            tone="light"
            preset="gallery"
            loading="eager"
            fetchPriority="high"
            aspectRatio="aspect-square"
            imgClassName="p-2 transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </button>

        {currentImage?.url && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open full-size product image view"
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-primary/95 px-3 py-1.5 text-xs font-semibold text-ink-primary shadow-sm transition-colors hover:border-accent-yellow hover:bg-accent-yellowLight"
          >
            <Expand className="h-3.5 w-3.5" aria-hidden="true" />
            Zoom
          </button>
        )}
      </div>

      {images.length > 1 && (
        <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5" role="list" aria-label="Product thumbnails">
          {images.map((img, idx) => {
            const isSelected = img.url === currentImage?.url;
            return (
              <button
                key={`${img.url}-${idx}`}
                type="button"
                onClick={() => onSelectUrl(img.url)}
                aria-label={`View ${img.alt || `${productName} angle ${idx + 1}`}`}
                aria-pressed={isSelected}
                className={cn(
                  'overflow-hidden rounded-xl border-2 bg-surface-primary p-0.5 transition-all',
                  isSelected
                    ? 'border-accent-yellow shadow-sm'
                    : 'border-line hover:border-ink-primary'
                )}
              >
                <ProductImage
                  src={img.url}
                  alt={img.alt || `${productName} thumbnail ${idx + 1}`}
                  isPlaceholder={img.isPlaceholder}
                  tone="light"
                  preset="thumb"
                  compact
                  loading="lazy"
                  aspectRatio="aspect-square"
                  className="border-0 p-1.5"
                />
              </button>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {lightboxOpen && currentImage?.url && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`${productName} large image preview`}
          >
            <MotionDiv
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightboxOpen(false)}
              className="fixed inset-0 bg-ink-primary/80 backdrop-blur-[2px]"
            />

            <MotionDiv
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-surface-primary p-4 shadow-2xl sm:p-6"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="truncate font-heading text-sm font-bold text-ink-primary">
                  {currentImage.alt || productName}
                </p>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close large image view"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-secondary text-ink-primary hover:border-ink-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="relative flex max-h-[70vh] min-h-[300px] items-center justify-center rounded-xl bg-surface-secondary p-4">
                <ProductImage
                  src={currentImage.url}
                  alt={currentImage.alt || productName}
                  isPlaceholder={currentImage.isPlaceholder}
                  preset="lightbox"
                  loading="eager"
                  fetchPriority="high"
                  showFrame={false}
                  aspectRatio=""
                  width={1200}
                  height={1200}
                  className="h-full w-full"
                  imgClassName="max-h-[62vh] max-w-full object-contain"
                />

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-primary text-ink-primary shadow-sm hover:border-accent-yellow hover:bg-accent-yellowLight"
                    >
                      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-primary text-ink-primary shadow-sm hover:border-accent-yellow hover:bg-accent-yellowLight"
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={`lb-${img.url}-${idx}`}
                      type="button"
                      onClick={() => onSelectUrl(img.url)}
                      aria-label={`Select image ${idx + 1}`}
                      className={cn(
                        'h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 bg-surface-secondary p-1',
                        img.url === currentImage.url
                          ? 'border-accent-yellow'
                          : 'border-line hover:border-ink-primary'
                      )}
                    >
                      <ProductImage
                        src={img.url}
                        alt={img.alt || `${productName} ${idx + 1}`}
                        preset="thumb"
                        loading="lazy"
                        compact
                        showFrame={false}
                        aspectRatio=""
                        width={112}
                        height={112}
                        className="h-full w-full"
                        imgClassName="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </MotionDiv>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
