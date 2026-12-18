import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Lock,
  Package,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const MotionDiv = motion.div;
const MotionSpan = motion.span;

const AUTO_ADVANCE_MS = 2000;

const SLIDE_1_HEADLINE = ['FUEL YOUR', 'NEXT LEVEL.', 'TRAIN PURE.'];
const SLIDE_2_HEADLINE = ['REAL NUTRITION.', 'REAL STRENGTH.'];
const SLIDE_3_HEADLINE = ['FUEL YOUR STRENGTH.', 'BUILD YOUR POTENTIAL.'];

const HERO_WEBP_SRCSET =
  '/images/hero-stack-640.webp 640w, /images/hero-stack-960.webp 960w, /images/hero-stack.webp 1400w';
const HERO_SIZES = '(max-width: 640px) 92vw, (max-width: 1024px) 78vw, 600px';
const HERO_FALLBACK_SRC = '/images/hero-stack.png';

const AMERICAN_MUSCLE_CATALOG_URL = 'https://americanmusclenutrition.net/collections/supplements';
const AMERICANZ_MUSCLES_URL = 'https://www.americanzmuscles.com/';

const AZM_LAYERED_PRODUCTS = [
  {
    id: 'professional-iso-hydro',
    webp: '/images/americanz-muscles/professional-iso-hydro.webp',
    png: '/images/americanz-muscles/professional-iso-hydro.png',
    alt: 'Americanz Muscles Professional ISO Hydro 5 lbs Canadian hydrolyzed whey isolate tub',
    wrapperClass: 'left-1/2 top-[44%] z-20 w-[62%] max-w-[310px] -translate-x-1/2 -translate-y-1/2',
    delay: 0.06,
    floatY: 4,
    floatDuration: 6.2,
    isFocal: true,
  },
  {
    id: 'professional-protein',
    webp: '/images/americanz-muscles/professional-protein.webp',
    png: '/images/americanz-muscles/professional-protein.png',
    alt: 'Americanz Muscles Professional Protein 2 lbs Canadian protein powder tub',
    wrapperClass: 'bottom-[3%] left-[2%] z-30 w-[39%] max-w-[195px] sm:bottom-[4%] sm:left-[4%]',
    delay: 0.16,
    floatY: 5,
    floatDuration: 5.4,
  },
  {
    id: 'frenzy-preworkout',
    webp: '/images/americanz-muscles/frenzy-preworkout.webp',
    png: '/images/americanz-muscles/frenzy-preworkout.png',
    alt: 'Americanz Muscles Frenzy Pre-Workout Canadian performance tub',
    wrapperClass: 'bottom-[5%] right-[2%] z-30 w-[38%] max-w-[190px] sm:bottom-[6%] sm:right-[4%]',
    delay: 0.24,
    floatY: 6,
    floatDuration: 5.7,
  },
];

const AM_LAYERED_PRODUCTS = [
  {
    id: 'whey-armor',
    webp: '/images/american-muscle/whey-armor.webp',
    png: '/images/american-muscle/whey-armor.png',
    alt: 'American Muscle Nutrition USA Whey Armor 100% Isolate Protein Chocolate tub',
    wrapperClass: 'right-[3%] top-[4%] z-10 w-[39%] max-w-[205px] sm:right-[5%] sm:top-[5%]',
    delay: 0.12,
    floatY: 5,
    floatDuration: 5.8,
  },
  {
    id: 'whey-isolate',
    webp: '/images/american-muscle/whey-isolate.webp',
    png: '/images/american-muscle/whey-isolate.png',
    alt: 'American Muscle Nutrition USA Whey Protein Isolate Chocolate Milkshake tub',
    wrapperClass:
      'left-1/2 top-1/2 z-20 w-[56%] max-w-[285px] -translate-x-1/2 -translate-y-[50%]',
    delay: 0.05,
    floatY: 4,
    floatDuration: 6.4,
    isFocal: true,
  },
  {
    id: 'creatine',
    webp: '/images/american-muscle/creatine.webp',
    png: '/images/american-muscle/creatine.png',
    alt: 'American Muscle Nutrition USA Creatine Monohydrate Unflavored tub',
    wrapperClass: 'bottom-[3%] left-[2%] z-30 w-[37%] max-w-[190px] sm:bottom-[5%] sm:left-[3%]',
    delay: 0.2,
    floatY: 6,
    floatDuration: 5.2,
  },
  {
    id: 'preworkout',
    webp: '/images/american-muscle/preworkout-citrus.webp',
    png: '/images/american-muscle/preworkout-citrus.png',
    alt: 'American Muscle Nutrition USA Pump Pre-Workout Citrus Blast tub',
    wrapperClass: 'bottom-[5%] right-[1%] z-30 w-[40%] max-w-[205px] sm:bottom-[7%] sm:right-[3%]',
    delay: 0.26,
    floatY: 5,
    floatDuration: 5.5,
  },
];

function HeroCollectionVisual({ prefersReducedMotion }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => {
    const imgEl = imgRef.current;
    if (imgEl) {
      imgEl.setAttribute('fetchpriority', 'high');
    }
  }, []);

  useLayoutEffect(() => {
    const imgEl = imgRef.current;
    if (!imgEl || !imgEl.complete) return;
    if (imgEl.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setFailed(true);
    }
  }, []);

  return (
    <div className="relative mx-auto flex w-full max-w-[440px] items-center justify-center sm:max-w-[520px] lg:ml-auto lg:mr-0 lg:max-w-[600px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.92)_0%,rgba(253,230,138,0.28)_50%,transparent_74%)] blur-xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[78%] w-[78%] rounded-full border border-[#D6B878]/30 bg-white/35 shadow-[0_24px_60px_-24px_rgba(166,133,56,0.18)]"
      />

      <MotionDiv
        animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{
          duration: 6.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative z-10 w-full"
      >
        {failed ? (
          <div
            role="img"
            aria-label="One Science Nutrition supplement collection"
            className="flex aspect-[1400/1086] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-[#D6B878]/40 bg-[#FAF6EA] p-8 text-center shadow-sm"
          >
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D6B878]/50 bg-accent-yellowLight text-ink-primary">
              <Package className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="font-heading text-sm font-bold text-ink-primary">
              One Science Nutrition Collection
            </p>
          </div>
        ) : (
          <div className="relative aspect-[1400/1086] w-full">
            {!loaded && (
              <div
                aria-hidden="true"
                className="absolute inset-0 animate-pulse rounded-3xl bg-[#F5ECCF]/55"
              />
            )}
            <picture className="block h-full w-full">
              <source type="image/webp" srcSet={HERO_WEBP_SRCSET} sizes={HERO_SIZES} />
              <img
                ref={imgRef}
                src={HERO_FALLBACK_SRC}
                alt="One Science Nutrition 100% Premium Whey Protein, 100% Micronized Creatine, Sniper Pre-Workout, and Shaker collection"
                width={1400}
                height={1086}
                loading="eager"
                decoding="async"
                onLoad={() => setLoaded(true)}
                onError={() => {
                  console.warn('[HeroSection] Failed to load hero collection artwork:', HERO_FALLBACK_SRC);
                  setFailed(true);
                }}
                className={`mx-auto h-full w-full object-contain transition-opacity duration-200 drop-shadow-[0_18px_28px_rgba(23,23,23,0.12)] select-none ${loaded ? 'opacity-100' : 'opacity-0'
                  }`}
              />
            </picture>
          </div>
        )}

        <div
          aria-hidden="true"
          className="mx-auto -mt-3 h-5 w-[76%] rounded-full bg-[#7A6330]/15 blur-lg"
        />
      </MotionDiv>
    </div>
  );
}

function AmericanMuscleLayeredVisual({ prefersReducedMotion }) {
  return (
    <div className="relative mx-auto flex h-[340px] w-full max-w-[460px] items-center justify-center sm:h-[410px] sm:max-w-[540px] lg:ml-auto lg:mr-0 lg:h-[450px] lg:max-w-[580px]">
      {/* Warm spotlight halo behind layered studio tubs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.96)_0%,rgba(253,230,138,0.48)_54%,transparent_76%)] blur-xl"
      />

      {/* Athletic geometric framing rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[84%] w-[84%] rounded-full border-2 border-accent-yellow/30 bg-white/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[68%] w-[68%] rounded-full border border-dashed border-ink-primary/15"
      />

      {AM_LAYERED_PRODUCTS.map((item) => (
        <div key={item.id} className={`absolute ${item.wrapperClass}`}>
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: item.delay, ease: [0.22, 1, 0.36, 1] }}
          >
            <MotionDiv
              animate={prefersReducedMotion ? undefined : { y: [0, -item.floatY, 0] }}
              transition={{
                duration: item.floatDuration,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              <picture className="block w-full">
                <source type="image/webp" srcSet={item.webp} />
                <img
                  src={item.png}
                  alt={item.alt}
                  width={800}
                  height={800}
                  loading="eager"
                  decoding="async"
                  className={`h-auto w-full object-contain select-none ${item.isFocal
                      ? 'drop-shadow-[0_24px_32px_rgba(23,23,23,0.22)]'
                      : 'drop-shadow-[0_16px_22px_rgba(23,23,23,0.16)]'
                    }`}
                />
              </picture>
            </MotionDiv>
          </MotionDiv>
        </div>
      ))}
    </div>
  );
}

function PrimaryHeroSlide({ prefersReducedMotion }) {
  return (
    <MotionDiv
      key="slide-primary"
      initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 16 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
      style={{
        background: 'linear-gradient(135deg, #FFFFFF 0%, #FCF9F1 55%, #F6EEDB 100%)',
      }}
    >
      {/* Subtle Warm Ivory Decorative Ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full border border-[#E9DFC0]/80 bg-[#FBF7EB]/70"
      />

      {/* Desktop Soft Champagne Gold Geometric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[51%] lg:block"
      >
        <div
          className="h-full w-full"
          style={{
            clipPath: 'polygon(18% 0%, 100% 0%, 100% 100%, 0% 100%)',
            background: 'linear-gradient(145deg, #FCF8EC 0%, #F6EBC9 52%, #EEDBA4 100%)',
          }}
        />
        <div
          className="absolute inset-0 bg-[#E6CD88]/45"
          style={{ clipPath: 'polygon(18% 0%, 20.4% 0%, 2.4% 100%, 0% 100%)' }}
        />
        <div
          className="absolute inset-0 bg-accent-yellow/55"
          style={{ clipPath: 'polygon(17.5% 0%, 18.1% 0%, 0.6% 100%, 0% 100%)' }}
        />
      </div>

      {/* Mobile & Tablet Soft Champagne Gold Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] lg:hidden"
        style={{
          clipPath: 'polygon(0% 12%, 100% 0%, 100% 100%, 0% 100%)',
          background: 'linear-gradient(180deg, #FBF6E7 0%, #F3E4BC 100%)',
        }}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 md:pt-16 md:pb-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-20">
        {/* LEFT COLUMN */}
        <div className="relative z-10 lg:col-span-6">
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E5C97B] bg-[#FFF8DF] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-ink-primary shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-ink-primary" aria-hidden="true" />
              Premium Sports Nutrition
            </span>
          </MotionDiv>

          <h1 className="mt-5 font-heading text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl lg:text-[58px] lg:leading-[1.03]">
            {SLIDE_1_HEADLINE.map((line, idx) => (
              <span key={line} className="block overflow-hidden">
                <MotionSpan
                  className={
                    idx === 1
                      ? 'my-1 inline-block rounded-lg bg-surface-dark px-3 py-0.5 text-accent-yellow'
                      : 'inline-block'
                  }
                  initial={prefersReducedMotion ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 0.42,
                    delay: 0.06 + idx * 0.09,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {line}
                </MotionSpan>
              </span>
            ))}
          </h1>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.28 }}
          >
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-[17px]">
              Curated whey proteins, hydrolyzed isolates, micronized creatine, mass gainers, and
              daily micronutrients from globally trusted brands—with original packaging preserved.
            </p>
          </MotionDiv>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.36 }}
            className="mt-8 flex flex-wrap items-center gap-3.5"
          >
            <MotionDiv
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="inline-block rounded-xl"
            >
              <Link
                to="/shop"
                className="group inline-flex items-center gap-2 rounded-xl bg-accent-yellow px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-primary shadow-md transition-colors hover:bg-[#CA9A06]"
              >
                Shop Now
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </MotionDiv>

            <MotionDiv
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="inline-block rounded-xl"
            >
              <Link
                to="/brands"
                className="inline-flex items-center gap-2 rounded-xl border border-ink-primary bg-surface-primary px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-primary transition-colors hover:bg-surface-dark hover:text-surface-primary"
              >
                Explore Brands
              </Link>
            </MotionDiv>
          </MotionDiv>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.45 }}
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-line pt-5 text-xs font-semibold text-ink-secondary"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Genuine Brand Packaging
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Secure Shopping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Fast India Dispatch
            </span>
          </MotionDiv>
        </div>

        {/* RIGHT COLUMN */}
        <div className="relative z-10 lg:col-span-6">
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          >
            <HeroCollectionVisual prefersReducedMotion={prefersReducedMotion} />
          </MotionDiv>
        </div>
      </div>
    </MotionDiv>
  );
}

function AmericanMuscleHeroSlide({ prefersReducedMotion }) {
  return (
    <MotionDiv
      key="slide-american-muscle"
      initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
      style={{
        background: 'linear-gradient(135deg, #FFFFFF 0%, #FFFDF4 52%, #FEF3C7 100%)',
      }}
    >
      {/* Subtle athletic accent corner graphic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full border border-accent-yellowSoft/70 bg-accent-yellowLight/60"
      />

      {/* Desktop Warm Yellow Geometric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[52%] lg:block"
      >
        <div
          className="h-full w-full"
          style={{
            clipPath: 'polygon(16% 0%, 100% 0%, 100% 100%, 0% 100%)',
            background: 'linear-gradient(145deg, #FFF8DC 0%, #FDE68A 62%, #FCD34D 100%)',
          }}
        />
        <div
          className="absolute inset-0 bg-accent-yellow/35"
          style={{ clipPath: 'polygon(16% 0%, 18.4% 0%, 2.4% 100%, 0% 100%)' }}
        />
        <div
          className="absolute inset-0 bg-ink-primary/10"
          style={{ clipPath: 'polygon(15.2% 0%, 15.7% 0%, 0.5% 100%, 0% 100%)' }}
        />
      </div>

      {/* Mobile & Tablet Warm Yellow Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] lg:hidden"
        style={{
          clipPath: 'polygon(0% 12%, 100% 0%, 100% 100%, 0% 100%)',
          background: 'linear-gradient(180deg, #FFF7D6 0%, #FDE68A 100%)',
        }}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 md:pt-16 md:pb-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-20">
        {/* LEFT COLUMN — Official US Logo, Campaign Headline, Copy & CTAs */}
        <div className="relative z-10 lg:col-span-6">
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-wrap items-center gap-3.5"
          >
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-line bg-surface-primary px-3 py-1.5 shadow-sm">
              <picture className="block shrink-0">
                <source type="image/webp" srcSet="/images/american-muscle/logo-320.webp" />
                <img
                  src="/images/american-muscle/logo.png"
                  alt="American Muscle Nutrition USA official logo"
                  width={120}
                  height={158}
                  loading="eager"
                  decoding="async"
                  className="h-10 w-auto object-contain sm:h-11"
                />
              </picture>
              <div className="border-l border-line pl-2.5">
                <span className="block font-heading text-[11px] font-bold uppercase tracking-[0.16em] text-ink-primary">
                  American Muscle Nutrition
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Official USA Catalogue
                </span>
              </div>
            </div>
          </MotionDiv>

          <h1 className="mt-5 font-heading text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl lg:text-[58px] lg:leading-[1.03]">
            {SLIDE_2_HEADLINE.map((line, idx) => (
              <span key={line} className="block overflow-hidden">
                <MotionSpan
                  className={
                    idx === 1
                      ? 'my-1 inline-block rounded-lg bg-surface-dark px-3.5 py-0.5 text-accent-yellow shadow-sm'
                      : 'inline-block'
                  }
                  initial={prefersReducedMotion ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 0.42,
                    delay: 0.08 + idx * 0.1,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {line}
                </MotionSpan>
              </span>
            ))}
          </h1>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.25 }}
          >
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-[17px]">
              Discover American Muscle Nutrition – premium supplements built for people who push
              beyond their limits.
            </p>
          </MotionDiv>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.34 }}
            className="mt-8 flex flex-wrap items-center gap-3.5"
          >
            <MotionDiv
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="inline-block rounded-xl"
            >
              <a
                href={AMERICAN_MUSCLE_CATALOG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 rounded-xl bg-accent-yellow px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-primary shadow-md transition-colors hover:bg-[#CA9A06]"
              >
                Shop American Muscle
                <ExternalLink
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </MotionDiv>

            <MotionDiv
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="inline-block rounded-xl"
            >
              <Link
                to="/shop"
                className="group inline-flex items-center gap-2 rounded-xl border border-ink-primary bg-surface-primary px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-primary transition-colors hover:bg-surface-dark hover:text-surface-primary"
              >
                Explore Products
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </MotionDiv>
          </MotionDiv>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.44 }}
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-line pt-5 text-xs font-semibold text-ink-secondary"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Official US Formulations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Whey Isolate · Creatine · Pre-Workout
            </span>
          </MotionDiv>
        </div>

        {/* RIGHT COLUMN — Dramatic Layered American Muscle USA Products */}
        <div className="relative z-10 lg:col-span-6">
          <AmericanMuscleLayeredVisual prefersReducedMotion={prefersReducedMotion} />
        </div>
      </div>
    </MotionDiv>
  );
}

function AmericanzMusclesLayeredVisual({ prefersReducedMotion }) {
  return (
    <div className="relative mx-auto flex h-[340px] w-full max-w-[460px] items-center justify-center sm:h-[410px] sm:max-w-[540px] lg:ml-auto lg:mr-0 lg:h-[450px] lg:max-w-[580px]">
      {/* Subtle warm-yellow glow & geometric framing accents on clean white */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full bg-[radial-gradient(circle_at_center,rgba(253,230,138,0.45)_0%,rgba(255,248,220,0.65)_48%,transparent_76%)] blur-xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[80%] w-[80%] rounded-3xl rotate-3 border-2 border-accent-yellow/35 bg-surface-primary/65 shadow-sm"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[80%] w-[80%] rounded-3xl -rotate-2 border border-ink-primary/10"
      />

      {AZM_LAYERED_PRODUCTS.map((item) => (
        <div key={item.id} className={`absolute ${item.wrapperClass}`}>
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.93 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: item.delay, ease: [0.22, 1, 0.36, 1] }}
          >
            <MotionDiv
              animate={prefersReducedMotion ? undefined : { y: [0, -item.floatY, 0] }}
              transition={{
                duration: item.floatDuration,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              <picture className="block w-full">
                <source type="image/webp" srcSet={item.webp} />
                <img
                  src={item.png}
                  alt={item.alt}
                  width={800}
                  height={800}
                  loading="eager"
                  decoding="async"
                  className={`h-auto w-full object-contain select-none ${item.isFocal
                      ? 'drop-shadow-[0_24px_32px_rgba(23,23,23,0.2)]'
                      : 'drop-shadow-[0_16px_22px_rgba(23,23,23,0.16)]'
                    }`}
                />
              </picture>
            </MotionDiv>
          </MotionDiv>
        </div>
      ))}
    </div>
  );
}

function AmericanzMusclesHeroSlide({ prefersReducedMotion }) {
  return (
    <MotionDiv
      key="slide-americanz-muscles"
      initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative bg-surface-primary"
    >
      {/* Subtle Left Decorative Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 top-10 h-56 w-56 rounded-full border border-accent-yellowSoft/80 bg-accent-yellowLight/45"
      />

      {/* Clean White Right-Side Athletic Yellow Graphic Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[50%] lg:block"
      >
        <div
          className="h-full w-full bg-accent-yellowLight/70"
          style={{ clipPath: 'polygon(22% 0%, 100% 0%, 100% 100%, 4% 100%)' }}
        />
        <div
          className="absolute inset-0 bg-accent-yellow"
          style={{ clipPath: 'polygon(21.2% 0%, 22.3% 0%, 4.3% 100%, 3.2% 100%)' }}
        />
        <div
          className="absolute inset-0 bg-ink-primary/8"
          style={{ clipPath: 'polygon(20.2% 0%, 20.6% 0%, 2.6% 100%, 2.2% 100%)' }}
        />
      </div>

      {/* Mobile & Tablet Clean Bottom Yellow Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-accent-yellowLight/60 lg:hidden"
        style={{ clipPath: 'polygon(0% 14%, 100% 0%, 100% 100%, 0% 100%)' }}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 md:pt-16 md:pb-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-20">
        {/* LEFT COLUMN — Official Canadian Logo, Headline, Description & Buttons */}
        <div className="relative z-10 lg:col-span-6">
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="flex flex-wrap items-center gap-3.5"
          >
            <div className="inline-flex items-center gap-3 rounded-2xl border border-line bg-surface-primary px-3.5 py-2 shadow-sm">
              <picture className="block shrink-0">
                <source type="image/webp" srcSet="/images/americanz-muscles/logo-320.webp" />
                <img
                  src="/images/americanz-muscles/logo.png"
                  alt="Americanz Muscles Sports Nutrition official logo"
                  width={120}
                  height={92}
                  loading="eager"
                  decoding="async"
                  className="h-9 w-auto object-contain sm:h-10"
                />
              </picture>
              <div className="border-l border-line pl-3">
                <span className="block font-heading text-[11px] font-bold uppercase tracking-[0.16em] text-ink-primary">
                  Americanz Muscles
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Manufactured in Canada
                </span>
              </div>
            </div>
          </MotionDiv>

          <h1 className="mt-5 font-heading text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            {SLIDE_3_HEADLINE.map((line, idx) => (
              <span key={line} className="block overflow-hidden">
                <MotionSpan
                  className={
                    idx === 1
                      ? 'inline-block border-b-4 border-accent-yellow pb-0.5 text-ink-primary'
                      : 'inline-block text-ink-primary'
                  }
                  initial={prefersReducedMotion ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 0.42,
                    delay: 0.08 + idx * 0.1,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {line}
                </MotionSpan>
              </span>
            ))}
          </h1>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.25 }}
          >
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-[17px]">
              Explore Americanz Muscles sports nutrition products, manufactured in Canada.
            </p>
          </MotionDiv>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.34 }}
            className="mt-8 flex flex-wrap items-center gap-3.5"
          >
            <MotionDiv
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="inline-block rounded-xl"
            >
              <a
                href={AMERICANZ_MUSCLES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 rounded-xl bg-accent-yellow px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-primary shadow-md transition-colors hover:bg-[#CA9A06]"
              >
                Shop Americanz Muscles
                <ExternalLink
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </MotionDiv>

            <MotionDiv
              whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              className="inline-block rounded-xl"
            >
              <Link
                to="/shop"
                className="group inline-flex items-center gap-2 rounded-xl border border-ink-primary bg-surface-primary px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-ink-primary transition-colors hover:bg-surface-dark hover:text-surface-primary"
              >
                Explore Products
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </MotionDiv>
          </MotionDiv>

          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.44 }}
            className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-line pt-5 text-xs font-semibold text-ink-secondary"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Manufactured in Canada
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              Professional Protein · Professional ISO Hydro
            </span>
          </MotionDiv>
        </div>

        {/* RIGHT COLUMN — Genuine Canadian Product Composition */}
        <div className="relative z-10 lg:col-span-6">
          <AmericanzMusclesLayeredVisual prefersReducedMotion={prefersReducedMotion} />
        </div>
      </div>
    </MotionDiv>
  );
}

const SLIDE_LABELS = [
  'Sports Nutrition Collection',
  'American Muscle USA',
  'Americanz Muscles Canada',
];

export default function HeroSection() {
  const prefersReducedMotion = useReducedMotion();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slideCount = SLIDE_LABELS.length;

  useEffect(() => {
    if (prefersReducedMotion || isPaused) return undefined;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      setActiveSlide((prev) => (prev + 1) % slideCount);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isPaused, slideCount]);

  const goToSlide = (idx) => {
    setActiveSlide(((idx % slideCount) + slideCount) % slideCount);
  };

  return (
    <section
      aria-label="Featured nutrition campaigns"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      className="relative overflow-hidden border-b border-line bg-surface-primary"
    >
      <AnimatePresence mode="wait" initial={false}>
        {activeSlide === 0 && (
          <PrimaryHeroSlide key="hero-slide-0" prefersReducedMotion={prefersReducedMotion} />
        )}
        {activeSlide === 1 && (
          <AmericanMuscleHeroSlide key="hero-slide-1" prefersReducedMotion={prefersReducedMotion} />
        )}
        {activeSlide === 2 && (
          <AmericanzMusclesHeroSlide key="hero-slide-2" prefersReducedMotion={prefersReducedMotion} />
        )}
      </AnimatePresence>

      {/* Bottom Slide Switcher Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-30 flex items-center justify-center px-4">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-line/80 bg-surface-primary/90 px-2.5 py-1.5 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={() => goToSlide(activeSlide - 1)}
            aria-label="Previous hero slide"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-secondary hover:text-ink-primary"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Hero showcase slides">
            {SLIDE_LABELS.map((label, idx) => {
              const isSelected = activeSlide === idx;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Show ${label}`}
                  onClick={() => goToSlide(idx)}
                  className={`relative h-2 rounded-full transition-all duration-300 ${isSelected
                      ? 'w-7 bg-accent-yellow shadow-sm'
                      : 'w-2 bg-ink-primary/20 hover:bg-ink-primary/40'
                    }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => goToSlide(activeSlide + 1)}
            aria-label="Next hero slide"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-secondary hover:text-ink-primary"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
