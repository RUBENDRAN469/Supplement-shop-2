import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const TOP_ROW_BRANDS = [
  { name: 'Optimum Nutrition', slug: 'optimum-nutrition', origin: 'USA', region: 'International', logo: '/images/brands/optimum-nutrition.jpg' },
  { name: 'Avvatar India', slug: 'avvatar', origin: 'India', region: 'India', logo: '/images/brands/avvatar.png' },
  { name: 'Myprotein', slug: 'myprotein', origin: 'UK', region: 'International', logo: '/images/brands/myprotein.jpg' },
  { name: 'MuscleBlaze', slug: 'muscleblaze', origin: 'India', region: 'India', logo: '/images/brands/muscleblaze.jpg' },
  { name: 'BSN', slug: 'bsn', origin: 'USA', region: 'International', logo: '/images/brands/bsn.svg' },
  { name: 'AS-IT-IS Nutrition', slug: 'as-it-is-nutrition', origin: 'India', region: 'India', logo: '/images/brands/as-it-is-nutrition.jpg' },
  { name: '1UP Nutrition', slug: '1up-nutrition', origin: 'USA', region: 'International', logo: '/images/brands/1up-nutrition.svg' },
  { name: 'One Science Nutrition', slug: 'one-science-nutrition', origin: 'Hungary / India', region: 'India', logo: '/images/brands/one-science-nutrition.png' },
  { name: 'Cellucor', slug: 'cellucor', origin: 'USA', region: 'International', logo: '/images/brands/cellucor.jpg' },
  { name: 'Nutrabay', slug: 'nutrabay', origin: 'India', region: 'India', logo: '/images/brands/nutrabay.jpg' },
  { name: 'Dymatize', slug: 'dymatize', origin: 'USA', region: 'International', logo: '/images/brands/dymatize.jpg' },
  { name: 'Naturaltein', slug: 'naturaltein', origin: 'India', region: 'India', logo: '/images/brands/naturaltein.svg' },
  { name: 'Rule 1 Proteins', slug: 'rule-1-proteins', origin: 'USA', region: 'International', logo: '/images/brands/rule-1-proteins.jpg' },
  {
    name: 'Fast&Up',
    slug: 'fast-and-up',
    origin: 'India',
    region: 'India',
    logo: '/images/brands/fast-and-up.png',
    imgFilterClass: 'brightness-[0.18] saturate-150',
  },
  { name: 'Isopure', slug: 'isopure', origin: 'USA', region: 'International', logo: '/images/brands/isopure.jpg' },
];

const BOTTOM_ROW_BRANDS = [
  { name: 'Gaspari Nutrition', slug: 'gaspari-nutrition', origin: 'USA', region: 'International', logo: '/images/brands/gaspari-nutrition.png' },
  { name: 'MaxN Nutrition', slug: 'maxn-nutrition', origin: 'India', region: 'India', logo: '/images/brands/maxn-nutrition.png' },
  { name: 'GNC', slug: 'gnc', origin: 'USA', region: 'International', logo: '/images/brands/gnc.png' },
  { name: 'HK Vitals', slug: 'hk-vitals', origin: 'India', region: 'India', logo: '/images/brands/hk-vitals.svg' },
  { name: 'MuscleTech', slug: 'muscletech', origin: 'USA', region: 'International', logo: '/images/brands/muscletech.png' },
  { name: 'Bigmuscles Nutrition', slug: 'bigmuscles-nutrition', origin: 'India', region: 'India', logo: '/images/brands/bigmuscles-nutrition.svg' },
  { name: 'Applied Nutrition', slug: 'applied-nutrition', origin: 'UK', region: 'International', logo: '/images/brands/applied-nutrition.jpg' },
  { name: 'Nakpro Nutrition', slug: 'nakpro-nutrition', origin: 'India', region: 'India', logo: '/images/brands/nakpro-nutrition.svg' },
  { name: 'Labrada Nutrition', slug: 'labrada-nutrition', origin: 'USA', region: 'International', logo: '/images/brands/labrada-nutrition.jpg' },
  { name: 'Wellcore', slug: 'wellcore', origin: 'India', region: 'India', logo: '/images/brands/wellcore.svg' },
  { name: 'Weider', slug: 'weider', origin: 'USA', region: 'International', logo: '/images/brands/weider.svg' },
  { name: 'OZiva', slug: 'oziva', origin: 'India', region: 'India', logo: '/images/brands/oziva.svg' },
  { name: 'Universal Nutrition', slug: 'universal-nutrition', origin: 'USA', region: 'International', logo: '/images/brands/universal-nutrition.png' },
  { name: 'Carbamide Forte', slug: 'carbamide-forte', origin: 'India', region: 'India', logo: '/images/brands/carbamide-forte.png' },
  { name: 'Apex Vitals', slug: 'apex-vitals', origin: 'India', region: 'India', logo: '/images/brands/apex-vitals.jpg' },
];

function BrandLogoTile({ brand, activeSlugs, isDuplicate = false }) {
  const [imgFailed, setImgFailed] = useState(false);
  const isStocked = activeSlugs.has(brand.slug);
  const destination = isStocked ? `/brands/${brand.slug}` : '/brands';

  return (
    <Link
      to={destination}
      tabIndex={isDuplicate ? -1 : undefined}
      title={isStocked ? `Shop ${brand.name} (${brand.origin})` : `${brand.name} (${brand.origin})`}
      aria-label={
        isStocked
          ? `Shop ${brand.name} (${brand.origin}) collection`
          : `${brand.name} (${brand.origin}) — view brands`
      }
      className="group relative flex h-16 w-[148px] shrink-0 items-center justify-center px-4 transition-transform duration-200 hover:scale-105 sm:h-[72px] sm:w-[172px] sm:px-6"
    >
      {imgFailed ? (
        <span className="font-heading text-sm font-extrabold uppercase tracking-wider text-ink-primary text-center">
          {brand.name}
        </span>
      ) : (
        <img
          src={brand.logo}
          alt={`${brand.name} logo`}
          width={140}
          height={48}
          loading="eager"
          decoding="async"
          onError={() => {
            console.warn('[TrustedBrandsMarquee] Failed to load brand logo:', brand.logo);
            setImgFailed(true);
          }}
          className={`max-h-11 sm:max-h-12 max-w-full w-auto object-contain select-none ${
            brand.imgFilterClass || 'mix-blend-multiply'
          }`}
        />
      )}
    </Link>
  );
}

function MarqueeRow({ items, direction = 'ltr', activeSlugs }) {
  const trackClass = direction === 'rtl' ? 'aurea-brand-track-rtl' : 'aurea-brand-track-ltr';

  return (
    <div className="aurea-brand-marquee-row relative w-full overflow-hidden py-1">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-surface-primary to-transparent sm:w-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-surface-primary to-transparent sm:w-20"
      />

      <div className={`${trackClass} flex w-max items-center`}>
        <div className="flex shrink-0 items-center">
          {items.map((brand) => (
            <BrandLogoTile key={`pri-${brand.slug}`} brand={brand} activeSlugs={activeSlugs} />
          ))}
        </div>
        <div className="aurea-marquee-dup flex shrink-0 items-center" aria-hidden="true">
          {items.map((brand) => (
            <BrandLogoTile
              key={`dup-${brand.slug}`}
              brand={brand}
              activeSlugs={activeSlugs}
              isDuplicate
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TrustedBrandsMarquee({ brands = [] }) {
  const activeSlugs = useMemo(() => new Set(brands.map((b) => b.slug)), [brands]);

  return (
    <section
      aria-label="Our Trusted Brands"
      className="border-y border-line bg-surface-primary py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="font-heading text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Our Trusted Brands
          </h2>
        </div>

        <div className="mt-7 space-y-3 sm:mt-9 sm:space-y-4">
          <MarqueeRow items={TOP_ROW_BRANDS} direction="ltr" activeSlugs={activeSlugs} />
          <MarqueeRow items={BOTTOM_ROW_BRANDS} direction="rtl" activeSlugs={activeSlugs} />
        </div>
      </div>
    </section>
  );
}
