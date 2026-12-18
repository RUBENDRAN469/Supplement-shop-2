import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BadgePercent,
  ChevronLeft,
  ChevronRight,
  Mail,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { fetchBrands, fetchCategories, fetchProducts } from '@/services/catalogService';
import HeroSection from '@/components/home/HeroSection';
import TrustedBrandsMarquee from '@/components/home/TrustedBrandsMarquee';
import ProductImage from '@/components/common/ProductImage';
import ProductCard from '@/components/product/ProductCard';
import SectionHeader from '@/components/ui/SectionHeader';
import Badge from '@/components/ui/Badge';
import { usePageSeo } from '@/hooks/usePageSeo';
import { PRODUCT_GRID_CLASSES } from '@/utils/catalogFilters';

const MotionDiv = motion.div;
const MotionSection = motion.section;

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Genuine Brand Products',
    description: 'Authentic supplements sourced across established global and Indian nutrition brands.',
  },
  {
    icon: BadgePercent,
    title: 'Transparent MRP Pricing',
    description: 'Clear MRP comparisons and genuine discounts with zero inflated claims.',
  },
  {
    icon: Truck,
    title: 'Fast India Delivery',
    description: 'Protective parcel dispatch for tubs, pouches, canisters, and supplement bottles.',
  },
  {
    icon: Award,
    title: 'Secure Checkout Flow',
    description: 'Protected order review and physical label batch verification guidance.',
  },
];

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('');
  const categoryScrollRef = useRef(null);

  const scrollCategories = (direction) => {
    const el = categoryScrollRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  usePageSeo({
    title: 'Authentic Sports Nutrition & Wellness Supplements',
    description:
      'Shop genuine whey proteins, isolates, creatine, pre-workouts, multivitamins, and omega-3 supplements from Optimum Nutrition, MuscleTech, Dymatize, Myprotein, GNC, and more.',
    canonicalPath: '/',
  });

  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;

    fetchProducts({ limit: 100 })
      .then((prodRes) => {
        if (active) setAllProducts(prodRes.items);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    Promise.all([fetchCategories(), fetchBrands()])
      .then(([cats, brandList]) => {
        if (!active) return;
        setCategories(cats);
        setBrands(brandList);
      })
      .catch((err) => {
        if (active) setError((prev) => prev || err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  const bestSellers = useMemo(
    () => allProducts.filter((p) => p.isBestSeller).slice(0, 8),
    [allProducts]
  );

  const revealProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.12 },
        transition: { duration: 0.4, ease: 'easeOut' },
      };

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus(
      `Thanks! ${newsletterEmail.trim()} is noted locally. Live newsletter delivery will connect once email dispatch is configured.`
    );
    setNewsletterEmail('');
  };

  return (
    <div className="bg-surface-primary">
      {/* 2. Single Animated Hero Section with Grouped Brand Composition */}
      <HeroSection products={allProducts} loading={loading} />

      {error && (
        <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-accent-yellow bg-accent-yellowLight p-4 text-sm font-medium text-ink-primary">
            Unable to load catalogue: {error}
          </div>
        </div>
      )}

      {/* 3. Trust Indicators */}
      <MotionSection
        {...revealProps}
        className="border-b border-line bg-surface-secondary py-10"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <MotionDiv
                  key={pillar.title}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.06 }}
                  className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface-primary p-5 shadow-sm"
                >
                  <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-yellow text-ink-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-heading text-sm font-bold text-ink-primary">
                      {pillar.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {pillar.description}
                    </p>
                  </div>
                </MotionDiv>
              );
            })}
          </div>
        </div>
      </MotionSection>

      {/* 4. Shop by Category Section */}
      <MotionSection
        {...revealProps}
        className="mx-auto max-w-7xl overflow-x-hidden bg-surface-primary px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="hidden w-20 sm:block" aria-hidden="true" />
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.18em] text-ink-primary sm:text-sm sm:text-center">
            Shop by Category
          </h2>
          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollCategories('left')}
                aria-label="Scroll categories left"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-primary text-ink-secondary transition-colors hover:border-ink-primary hover:text-ink-primary"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollCategories('right')}
                aria-label="Scroll categories right"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-primary text-ink-secondary transition-colors hover:border-ink-primary hover:text-ink-primary"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <Link
              to="/categories"
              className="text-xs font-medium text-ink-secondary transition-colors hover:text-ink-primary"
            >
              View all
            </Link>
          </div>
        </div>

        <div
          ref={categoryScrollRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 sm:gap-7"
        >
          {categories.map((cat, idx) => (
            <MotionDiv
              key={cat.slug}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.24, delay: Math.min(idx * 0.025, 0.2) }}
              className="w-[136px] shrink-0 snap-start sm:w-[154px] lg:w-[160px]"
            >
              <Link
                to={`/categories/${cat.slug}`}
                className="group flex flex-col items-start text-left focus:outline-none"
              >
                <div className="w-full overflow-hidden rounded-xl bg-surface-primary">
                  <ProductImage
                    src={cat.image?.url}
                    alt={cat.image?.alt || cat.name}
                    preset="card"
                    tone="white"
                    showFrame={false}
                    aspectRatio="aspect-square"
                    className="p-1.5"
                    imgClassName="transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-2.5 w-full text-xs font-medium leading-snug text-ink-primary transition-colors group-hover:text-[#B45309] line-clamp-2">
                  {cat.name}
                </h3>
              </Link>
            </MotionDiv>
          ))}
        </div>
      </MotionSection>

      {/* 5. Our Trusted Brands (30 Indian & International Brands Auto-Scrolling Showcase) */}
      <TrustedBrandsMarquee brands={brands} />

      {/* 6. Best-Selling Products Section */}
      <MotionSection
        {...revealProps}
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <SectionHeader
          eyebrow="Customer Favorites"
          title="Best-Selling Products"
          subtitle="Genuine whey proteins, creatine, mass gainers, pre-workouts, and omega-3s."
          actionLabel="View Full Shop"
          actionTo="/shop"
        />

        <div className={`mt-8 py-1 ${PRODUCT_GRID_CLASSES}`}>
          {bestSellers.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </MotionSection>

      {/* 7. Promotional Banner */}
      <MotionSection
        {...revealProps}
        className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Link
            to="/categories/whey-isolate"
            className="group flex items-center justify-between gap-4 rounded-3xl border border-accent-yellowSoft bg-accent-yellowLight p-7 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <Badge variant="yellow">Lean Protein</Badge>
              <h2 className="mt-2.5 font-heading text-2xl font-bold text-ink-primary">
                Hydrolyzed & Whey Isolates
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Explore Dymatize ISO 100, Isopure Zero Carb, and One Science ISO Gold.
              </p>
            </div>
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-dark text-accent-yellow transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/categories/mass-gainers"
            className="group flex items-center justify-between gap-4 rounded-3xl bg-surface-dark p-7 text-surface-primary shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <Badge variant="yellow">Strength & Mass</Badge>
              <h2 className="mt-2.5 font-heading text-2xl font-bold text-surface-primary">
                Mass Gainers & Creatine
              </h2>
              <p className="mt-1 text-sm text-[#D4D4D4]">
                Shop One Science Anabolic Mass, ON Serious Mass, and Micronized Creatine.
              </p>
            </div>
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-yellow text-ink-primary transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </MotionSection>

      {/* 8. Customer testimonials omitted until genuine verified reviews are available in the database */}

      {/* 9. Newsletter Section */}
      <MotionSection
        {...revealProps}
        className="border-t border-line bg-surface-secondary py-16"
      >
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-yellow text-ink-primary shadow-sm">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-heading text-3xl font-bold text-ink-primary">
            Stay Updated on Restocks & New Arrivals
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-ink-secondary">
            Get alerts when popular flavours and pack sizes restock across Optimum Nutrition,
            MuscleTech, Dymatize, Myprotein, One Science Nutrition, and GNC.
          </p>

          <form
            onSubmit={handleNewsletterSubmit}
            className="mx-auto mt-6 flex max-w-md flex-col gap-2.5 sm:flex-row"
          >
            <input
              required
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Newsletter email address"
              className="flex-1 rounded-xl border border-line bg-surface-primary px-4 py-3 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent-yellow focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-accent-yellow px-6 py-3 text-sm font-bold text-ink-primary shadow-sm transition-colors hover:bg-[#CA9A06]"
            >
              Subscribe
            </button>
          </form>

          {newsletterStatus && (
            <p className="mx-auto mt-4 max-w-md rounded-xl border border-accent-yellowSoft bg-accent-yellowLight px-4 py-2.5 text-xs font-medium text-ink-primary">
              {newsletterStatus}
            </p>
          )}
        </div>
      </MotionSection>
    </div>
  );
}
