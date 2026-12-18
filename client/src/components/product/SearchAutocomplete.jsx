import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Search, Tag, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import ProductImage from '@/components/common/ProductImage';
import { fetchSearchSuggestions } from '@/services/catalogService';
import { formatInr } from '@/utils/formatters';
import {
  clearRecentSearches,
  getRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from '@/utils/searchHistory';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

const POPULAR_SEARCHES = [
  'Gold Standard Whey',
  'Creatine',
  'ISO 100',
  'Anabolic Mass',
  'Omega-3',
  'Pre-Workout',
];

export default function SearchAutocomplete({
  value = '',
  onCommitSearch,
  onSelectBrand,
  onSelectCategory,
  onSelectFlavour,
  onNavigateProduct,
  placeholder = 'Search by product name, brand, category, type (tub, pouch), or flavour...',
  autoFocus = false,
  className,
}) {
  const [inputValue, setInputValue] = useState(value);
  const [focused, setFocused] = useState(false);
  const [recentTerms, setRecentTerms] = useState(() => getRecentSearches());
  const [suggestions, setSuggestions] = useState({
    products: [],
    brands: [],
    categories: [],
    flavours: [],
    productTypes: [],
  });
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const containerRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  // Keep input synced with URL / browser Back & Forward navigation
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced URL/query commit while typing cleanly (avoids per-keystroke API bursts)
  useEffect(() => {
    if (inputValue === value) return undefined;
    const timer = window.setTimeout(() => {
      onCommitSearch?.(inputValue.trim());
    }, 320);
    return () => window.clearTimeout(timer);
  }, [inputValue, value, onCommitSearch]);

  // Debounced live suggestions lookup while typing
  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!focused || trimmed.length < 2) {
      setSuggestions({
        products: [],
        brands: [],
        categories: [],
        flavours: [],
        productTypes: [],
      });
      setLoadingSuggestions(false);
      return undefined;
    }

    let active = true;
    setLoadingSuggestions(true);
    const timer = window.setTimeout(() => {
      fetchSearchSuggestions(trimmed, 5)
        .then((data) => {
          if (active) setSuggestions(data);
        })
        .catch(() => {
          if (active) {
            setSuggestions({
              products: [],
              brands: [],
              categories: [],
              flavours: [],
              productTypes: [],
            });
          }
        })
        .finally(() => {
          if (active) setLoadingSuggestions(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [inputValue, focused]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) {
      setRecentTerms(saveRecentSearch(trimmed));
    }
    setFocused(false);
    onCommitSearch?.(trimmed, { immediate: true });
  };

  const handleClear = () => {
    setInputValue('');
    onCommitSearch?.('', { immediate: true });
  };

  const handleTermPick = (term) => {
    setInputValue(term);
    setRecentTerms(saveRecentSearch(term));
    setFocused(false);
    onCommitSearch?.(term, { immediate: true });
  };

  const hasAnySuggestions =
    suggestions.products.length > 0 ||
    suggestions.brands.length > 0 ||
    suggestions.categories.length > 0 ||
    suggestions.flavours.length > 0 ||
    suggestions.productTypes.length > 0;

  return (
    <div ref={containerRef} className={cn('relative flex-1', className)}>
      <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-secondary"
          aria-hidden="true"
        />
        <input
          autoFocus={autoFocus}
          type="text"
          value={inputValue}
          onFocus={() => {
            setRecentTerms(getRecentSearches());
            setFocused(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setFocused(false);
          }}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={placeholder}
          aria-label="Search supplement catalogue"
          aria-expanded={focused}
          className="w-full rounded-xl border border-line bg-surface-primary py-2.5 pl-10 pr-10 text-sm text-ink-primary placeholder:text-ink-secondary transition-colors focus:border-accent-yellow focus:outline-none"
        />
        {inputValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search query"
            className="absolute right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-secondary hover:text-ink-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </form>

      <AnimatePresence>
        {focused && (
          <MotionDiv
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{ duration: 0.16 }}
            className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-surface-primary p-4 shadow-xl"
          >
            {inputValue.trim().length < 2 ? (
              <div className="space-y-4">
                {recentTerms.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Recently Searched
                      </p>
                      <button
                        type="button"
                        onClick={() => setRecentTerms(clearRecentSearches())}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Clear
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {recentTerms.map((term) => (
                        <div
                          key={term}
                          className="inline-flex items-center rounded-full border border-line bg-surface-secondary pl-3 pr-1.5 py-1 text-xs font-medium text-ink-primary"
                        >
                          <button
                            type="button"
                            onClick={() => handleTermPick(term)}
                            className="hover:text-[#B45309]"
                          >
                            {term}
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove "${term}" from recent searches`}
                            onClick={() => setRecentTerms(removeRecentSearch(term))}
                            className="ml-1 rounded-full p-0.5 text-ink-secondary hover:text-ink-primary"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                    Popular Catalogue Searches
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleTermPick(term)}
                        className="rounded-full border border-line bg-surface-secondary px-3 py-1 text-xs font-semibold text-ink-primary transition-colors hover:border-accent-yellow hover:bg-accent-yellowLight"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : loadingSuggestions ? (
              <p className="text-xs text-ink-secondary">Finding matching supplements...</p>
            ) : !hasAnySuggestions ? (
              <div className="space-y-2 text-xs text-ink-secondary">
                <p>No instant suggestions for &ldquo;{inputValue.trim()}&rdquo;.</p>
                <p className="text-[11px]">
                  Try searching by product name, brand (Optimum Nutrition, Dymatize), packaging
                  type (tub, pouch, jar), or flavour.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {(suggestions.brands.length > 0 ||
                  suggestions.categories.length > 0 ||
                  suggestions.flavours.length > 0 ||
                  suggestions.productTypes.length > 0) && (
                  <div className="flex flex-wrap gap-2 border-b border-line pb-3">
                    {suggestions.categories.map((c) => (
                      <button
                        key={`cat-${c.slug}`}
                        type="button"
                        onClick={() => {
                          setFocused(false);
                          if (onSelectCategory) onSelectCategory(c.slug);
                          else handleTermPick(c.name);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-accent-yellowSoft bg-accent-yellowLight px-2.5 py-1 text-[11px] font-semibold text-ink-primary"
                      >
                        <Tag className="h-3 w-3" aria-hidden="true" />
                        Category: {c.name}
                      </button>
                    ))}
                    {suggestions.brands.map((b) => (
                      <button
                        key={`brand-${b.slug}`}
                        type="button"
                        onClick={() => {
                          setFocused(false);
                          if (onSelectBrand) onSelectBrand(b.slug);
                          else handleTermPick(b.name);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-secondary px-2.5 py-1 text-[11px] font-semibold text-ink-primary hover:border-accent-yellow"
                      >
                        Brand: {b.name}
                      </button>
                    ))}
                    {suggestions.flavours.map((f) => (
                      <button
                        key={`flv-${f.flavour}`}
                        type="button"
                        onClick={() => {
                          setFocused(false);
                          if (onSelectFlavour) onSelectFlavour(f.flavour);
                          else handleTermPick(f.flavour);
                        }}
                        className="rounded-full border border-line bg-surface-primary px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-ink-primary hover:text-ink-primary"
                      >
                        Flavour: {f.flavour}
                      </button>
                    ))}
                    {suggestions.productTypes.map((t) => (
                      <button
                        key={`type-${t.type}`}
                        type="button"
                        onClick={() => handleTermPick(t.type)}
                        className="rounded-full border border-line bg-surface-primary px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-ink-primary hover:text-ink-primary"
                      >
                        Type: {t.type} ({t.count})
                      </button>
                    ))}
                  </div>
                )}

                {suggestions.products.length > 0 && (
                  <ul className="divide-y divide-line">
                    {suggestions.products.map((prod) => (
                      <li key={prod.slug}>
                        <Link
                          to={`/products/${prod.slug}`}
                          onClick={() => {
                            setRecentTerms(saveRecentSearch(inputValue.trim()));
                            setFocused(false);
                            onNavigateProduct?.(prod);
                          }}
                          className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-secondary"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-primary p-1">
                            <ProductImage
                              src={prod.image?.url}
                              alt={prod.name}
                              preset="thumb"
                              loading="eager"
                              compact
                              showFrame={false}
                              aspectRatio=""
                              width={88}
                              height={88}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                              {prod.brandName} · {prod.categoryName}
                            </p>
                            <p className="truncate font-heading text-sm font-bold text-ink-primary">
                              {prod.name}
                            </p>
                          </div>
                          <span className="font-heading text-xs font-bold text-ink-primary">
                            {formatInr(prod.minPrice)}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-ink-secondary" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </MotionDiv>
        )}
      </AnimatePresence>
    </div>
  );
}
