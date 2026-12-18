import {
  CheckCircle2,
  FileText,
  FlaskConical,
  MessageSquare,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Alert, Badge, Card, ProductGridSkeleton } from '@/components/ui';
import ProductCard from '@/components/product/ProductCard';
import { PRODUCT_GRID_CLASSES } from '@/utils/catalogFilters';

const MotionSection = motion.section;

const FORM_FACTOR_LABELS = {
  tub: 'Sealed Plastic Tub',
  pouch: 'Resealable Pouch',
  jar: 'Sealed Supplement Jar',
  bottle: 'Protective Bottle',
  canister: 'Sealed Canister',
  'sachet-box': 'Single-Serve Sachet Box',
};

export default function ProductDetailSections({
  product,
  activeVariant,
  relatedProducts = [],
  relatedLoading = false,
}) {
  const prefersReducedMotion = useReducedMotion();

  const variants = product.variants || [];
  const uniqueFlavours = Array.from(new Set(variants.map((v) => v.flavour).filter(Boolean)));
  const uniqueSizes = Array.from(new Set(variants.map((v) => v.sizeLabel).filter(Boolean)));

  const verifiedFeatures = Array.isArray(product.keyFeatures) && product.keyFeatures.length > 0
    ? product.keyFeatures
    : [
        `Manufactured by ${product.manufacturerInfo?.name || product.brand?.name || 'Official Brand'}`,
        `Supplied in original ${(FORM_FACTOR_LABELS[product.formFactor] || product.formFactor || 'sealed').toLowerCase()} packaging`,
        `Available in ${uniqueFlavours.length} flavour${uniqueFlavours.length === 1 ? '' : 's'} (${uniqueFlavours.slice(0, 3).join(', ')}${uniqueFlavours.length > 3 ? ', ...' : ''})`,
        `Pack options: ${uniqueSizes.join(', ')}`,
      ];

  const specifications = [
    { label: 'Brand', value: product.brand?.name || '—' },
    {
      label: 'Manufacturer / Origin',
      value: [
        product.manufacturerInfo?.name || product.brand?.name,
        product.manufacturerInfo?.countryOfOrigin || product.brand?.countryOfOrigin,
      ]
        .filter(Boolean)
        .join(' · '),
    },
    { label: 'Category', value: product.category?.name || '—' },
    {
      label: 'Packaging Type',
      value: FORM_FACTOR_LABELS[product.formFactor] || product.formFactor || '—',
    },
    { label: 'Selected Flavour', value: activeVariant?.flavour || '—' },
    { label: 'Selected Pack Size', value: activeVariant?.sizeLabel || '—' },
    {
      label: 'Net Weight',
      value: activeVariant?.weightGrams ? `${activeVariant.weightGrams} g` : 'Verify on packaging',
    },
    { label: 'Selected Variant SKU', value: activeVariant?.sku || '—' },
    {
      label: 'Serving Size',
      value:
        product.isDetailsVerified && product.servingInfo?.servingSize
          ? product.servingInfo.servingSize
          : 'Refer to physical container label',
    },
    {
      label: 'Servings Per Container',
      value:
        product.isDetailsVerified && product.servingInfo?.servingsPerContainer
          ? String(product.servingInfo.servingsPerContainer)
          : 'Refer to physical container label',
    },
    {
      label: 'Inventory Source',
      value:
        product.inventorySource === 'live_supplier'
          ? 'Live Supplier Feed'
          : 'Catalog Reference Inventory',
    },
  ];

  const reviews = Array.isArray(product.reviews) ? product.reviews : [];
  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
      : null;

  const sectionAnim = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.08 },
        transition: { duration: 0.28 },
      };

  return (
    <div className="mt-14 space-y-12 border-t border-line pt-12">
      {/* Quick Jump Tabs */}
      <nav
        aria-label="Product detail sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-line bg-surface-secondary p-2"
      >
        {[
          { href: '#section-description', label: '1. Description' },
          { href: '#section-specifications', label: '2. Specifications' },
          { href: '#section-nutrition', label: '3. Ingredients & Nutrition' },
          { href: '#section-reviews', label: `4. Reviews (${reviews.length})` },
          { href: '#section-related', label: '5. Related Products' },
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="rounded-xl px-3.5 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface-primary hover:text-ink-primary"
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* 1. Product Description & Highlights */}
      <MotionSection id="section-description" {...sectionAnim} className="scroll-mt-24">
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-7">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
              <h2 className="font-heading text-xl font-bold text-ink-primary">
                Product Description
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              {product.description}
            </p>
            {product.brand?.description && (
              <div className="mt-5 rounded-xl border border-line bg-surface-secondary p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-primary">
                  About {product.brand.name}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {product.brand.description}
                </p>
              </div>
            )}
          </Card>

          <Card tone="softYellow" className="p-6 lg:col-span-5">
            <h3 className="font-heading text-lg font-bold text-ink-primary">
              Key Product Facts
            </h3>
            <ul className="mt-3 space-y-2.5">
              {verifiedFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-xs text-ink-primary">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-primary"
                    aria-hidden="true"
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Alert variant="warning" className="mt-5">
              {product.complianceNotice}
            </Alert>
          </Card>
        </div>
      </MotionSection>

      {/* 2. Product Specifications */}
      <MotionSection id="section-specifications" {...sectionAnim} className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent-yellow" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold text-ink-primary">
              Product Specifications
            </h2>
          </div>
          <Badge variant="neutral">Verified Catalog Metadata</Badge>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface-primary">
          <dl className="divide-y divide-line sm:grid sm:grid-cols-2 sm:divide-y-0">
            {specifications.map((spec, idx) => (
              <div
                key={spec.label}
                className={`flex items-center justify-between gap-4 border-b border-line px-5 py-3.5 text-xs ${
                  idx % 4 < 2 ? 'bg-surface-primary' : 'bg-surface-secondary/60'
                }`}
              >
                <dt className="font-semibold text-ink-secondary">{spec.label}</dt>
                <dd className="text-right font-bold text-ink-primary">{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </MotionSection>

      {/* 3. Ingredients & Nutritional Information */}
      <MotionSection id="section-nutrition" {...sectionAnim} className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-accent-yellow" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold text-ink-primary">
              Ingredients & Nutritional Information
            </h2>
          </div>
          <Badge variant={product.isDetailsVerified ? 'yellow' : 'neutral'}>
            {product.isDetailsVerified ? 'Label Verified' : 'Verify Physical Label'}
          </Badge>
        </div>

        {product.isDetailsVerified &&
        (product.ingredients || (product.nutritionFacts && product.nutritionFacts.length > 0)) ? (
          <div className="mt-4 grid gap-6 lg:grid-cols-12">
            {product.nutritionFacts?.length > 0 && (
              <div className="overflow-hidden rounded-2xl border border-line bg-surface-primary lg:col-span-7">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-secondary text-ink-primary">
                    <tr>
                      <th className="px-4 py-3 font-heading font-bold">Nutrient</th>
                      <th className="px-4 py-3 font-heading font-bold">Amount / Serving</th>
                      <th className="px-4 py-3 font-heading font-bold">% Daily Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {product.nutritionFacts.map((row) => (
                      <tr key={row.nutrient}>
                        <td className="px-4 py-2.5 font-semibold text-ink-primary">
                          {row.nutrient}
                        </td>
                        <td className="px-4 py-2.5 text-ink-secondary">{row.amountPerServing}</td>
                        <td className="px-4 py-2.5 text-ink-secondary">
                          {row.dailyValuePercent || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {product.ingredients && (
              <Card tone="muted" className="p-5 lg:col-span-5">
                <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-ink-primary">
                  Verified Ingredients
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  {product.ingredients}
                </p>
              </Card>
            )}
          </div>
        ) : (
          <Alert
            variant="info"
            title="Digital ingredient & nutrition panel pending manufacturer verification"
            className="mt-4"
          >
            <p>
              To ensure 100% factual accuracy and avoid unverified claims, macronutrient tables,
              allergen declarations, serving sizes, and FSSAI registration details are not guessed in
              this listing. Please examine the sealed physical packaging of{' '}
              <span className="font-semibold text-ink-primary">{product.name}</span> upon delivery
              before consumption.
            </p>
          </Alert>
        )}
      </MotionSection>

      {/* 4. Customer Reviews */}
      <MotionSection id="section-reviews" {...sectionAnim} className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-accent-yellow" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold text-ink-primary">
              Customer Reviews
            </h2>
          </div>
          {averageRating && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-yellowLight px-3 py-1 text-xs font-bold text-ink-primary">
              <Star className="h-3.5 w-3.5 fill-accent-yellow text-accent-yellow" />
              <span>{averageRating} / 5</span>
              <span className="text-ink-secondary">({reviews.length})</span>
            </div>
          )}
        </div>

        {reviews.length > 0 ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {reviews.map((review, idx) => (
              <Card key={`${review.authorName}-${idx}`} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading text-sm font-bold text-ink-primary">
                    {review.authorName}
                  </p>
                  <Badge variant="soft">{review.rating} ★</Badge>
                </div>
                {review.title && (
                  <p className="mt-2 text-xs font-bold text-ink-primary">{review.title}</p>
                )}
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{review.comment}</p>
              </Card>
            ))}
          </div>
        ) : (
          <Card tone="muted" className="mt-4 p-6">
            <p className="font-heading text-sm font-bold text-ink-primary">
              No verified customer reviews yet
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Only genuine reviews from completed customer orders are published on this store.
            </p>
          </Card>
        )}
      </MotionSection>

      {/* 5. Related Products */}
      <MotionSection id="section-related" {...sectionAnim} className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Badge variant="soft">More Genuine Options</Badge>
            <h2 className="mt-1.5 font-heading text-2xl font-bold text-ink-primary">
              Related Supplements
            </h2>
          </div>
        </div>

        {relatedLoading ? (
          <ProductGridSkeleton count={4} className="mt-7" />
        ) : relatedProducts.length > 0 ? (
          <div className={`mt-7 py-1 ${PRODUCT_GRID_CLASSES}`}>
            {relatedProducts.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        ) : null}
      </MotionSection>
    </div>
  );
}
