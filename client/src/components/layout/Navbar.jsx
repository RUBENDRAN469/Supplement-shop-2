import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Heart, Menu, Search, ShoppingBag, Tag, Trash2, User, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/hooks/useStore';
import { useAuth } from '@/hooks/useAuth';
import { clientEnv } from '@/config/env';
import ProductImage from '@/components/common/ProductImage';
import AnnouncementMarquee from '@/components/layout/AnnouncementMarquee';
import { fetchSearchSuggestions } from '@/services/catalogService';
import { Modal } from '@/components/ui';
import { formatInr } from '@/utils/formatters';
import {
  clearRecentSearches,
  getRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from '@/utils/searchHistory';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;
const MotionSpan = motion.span;

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop' },
  { to: '/categories', label: 'Categories' },
  { to: '/brands', label: 'Brands' },
  { to: '/about', label: 'About' },
  { to: '/faq', label: 'FAQ' },
];

const QUICK_SEARCH_TERMS = [
  'Gold Standard Whey',
  'NitroTech',
  'ISO 100',
  'Anabolic Mass',
  'Creatine',
  'Fish Oil',
];

export default function Navbar() {
  const { cartCount, wishlistCount } = useStore();
  const { user, isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState(() => getRecentSearches());
  const [quickSuggestions, setQuickSuggestions] = useState({
    products: [],
    brands: [],
    categories: [],
    flavours: [],
    productTypes: [],
  });
  const [searching, setSearching] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    setRecentSearches(getRecentSearches());
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setQuickSuggestions({
        products: [],
        brands: [],
        categories: [],
        flavours: [],
        productTypes: [],
      });
      return undefined;
    }

    let active = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      fetchSearchSuggestions(trimmed, 5)
        .then((data) => {
          if (active) setQuickSuggestions(data);
        })
        .catch(() => {
          if (active) {
            setQuickSuggestions({
              products: [],
              brands: [],
              categories: [],
              flavours: [],
              productTypes: [],
            });
          }
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery]);

  const submitSearchTerm = (rawTerm) => {
    const trimmed = String(rawTerm || '').trim();
    if (trimmed) {
      setRecentSearches(saveRecentSearch(trimmed));
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/shop');
    }
    setSearchOpen(false);
    setMobileOpen(false);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    submitSearchTerm(searchQuery);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface-primary/95 backdrop-blur">
        {/* Announcement Bar */}
        <div className="bg-surface-dark px-4 py-2 text-center text-xs font-medium text-surface-primary">
          <span>Authentic Multi-Brand Sports Nutrition · </span>
          <Link
            to="/shop"
            className="font-semibold text-accent-yellow underline-offset-2 hover:underline"
          >
            Shop Genuine Proteins, Creatine & Wellness
          </Link>
        </div>

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-yellow font-heading text-base font-bold text-ink-primary shadow-sm">
              AN
            </span>
            <div>
              <span className="block font-heading text-base font-bold tracking-tight text-ink-primary">
                {clientEnv.appName}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-secondary">
                Sports Nutrition
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((item) => {
              const isActive =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={cn(
                    'relative rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                    isActive ? 'text-ink-primary' : 'text-ink-secondary hover:text-ink-primary'
                  )}
                >
                  {isActive && (
                    <MotionSpan
                      layoutId={prefersReducedMotion ? undefined : 'nav-active-pill'}
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 -z-10 rounded-xl bg-accent-yellowLight border border-accent-yellowSoft"
                    />
                  )}
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open product search"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface-secondary px-3.5 text-sm font-medium text-ink-secondary transition-colors hover:border-ink-primary hover:text-ink-primary"
            >
              <Search className="h-4 w-4 text-ink-primary" aria-hidden="true" />
              <span className="hidden md:inline">Search supplements...</span>
            </button>

            <Link
              to={isAuthenticated ? '/account' : '/login'}
              aria-label={isAuthenticated ? 'Customer Account' : 'Sign In'}
              className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface-primary px-3 text-xs font-semibold text-ink-primary transition-colors hover:border-ink-primary hover:bg-surface-secondary"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline max-w-[96px] truncate">
                {isAuthenticated ? user?.name?.split(' ')[0] || 'Account' : 'Sign In'}
              </span>
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistCount} items)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-primary text-ink-primary transition-colors hover:border-ink-primary hover:bg-surface-secondary"
            >
              <Heart className="h-4 w-4" aria-hidden="true" />
              <AnimatePresence>
                {wishlistCount > 0 && (
                  <MotionSpan
                    key={wishlistCount}
                    initial={prefersReducedMotion ? false : { scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-surface-dark px-1 text-[11px] font-bold text-surface-primary"
                  >
                    {wishlistCount}
                  </MotionSpan>
                )}
              </AnimatePresence>
            </Link>

            <Link
              to="/cart"
              aria-label={`Shopping Cart (${cartCount} items)`}
              className="relative inline-flex h-10 items-center gap-2 rounded-xl bg-accent-yellow px-3.5 text-sm font-bold text-ink-primary shadow-sm transition-colors hover:bg-[#CA9A06]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              <MotionSpan
                key={cartCount}
                initial={prefersReducedMotion ? false : { scale: 1.25 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.2 }}
                className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-surface-dark px-1.5 text-[11px] font-bold text-surface-primary"
              >
                {cartCount}
              </MotionSpan>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-primary text-ink-primary lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <MotionDiv
              initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-line bg-surface-primary lg:hidden"
            >
              <nav aria-label="Mobile" className="px-4 py-4">
                <ul className="space-y-1">
                  {NAV_LINKS.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'block rounded-xl px-3.5 py-2.5 text-sm font-semibold',
                            isActive
                              ? 'bg-accent-yellowLight text-ink-primary'
                              : 'text-ink-secondary hover:bg-surface-secondary hover:text-ink-primary'
                          )
                        }
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                  <li>
                    <NavLink
                      to="/account"
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink-secondary hover:bg-surface-secondary hover:text-ink-primary"
                    >
                      My Account & Orders
                    </NavLink>
                  </li>
                  <li>
                    <NavLink
                      to="/contact"
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink-secondary hover:bg-surface-secondary hover:text-ink-primary"
                    >
                      Contact Us
                    </NavLink>
                  </li>
                </ul>
              </nav>
            </MotionDiv>
          )}
        </AnimatePresence>

        {/* Automatic Scrolling Announcement Marquee Below Navbar */}
        <AnnouncementMarquee />
      </header>

      {/* Polished Search Overlay */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search Catalogue"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSearchSubmit} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-secondary"
              aria-hidden="true"
            />
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, brand, category, type (tub, pouch), or flavour..."
              aria-label="Search supplements"
              className="w-full rounded-xl border border-line bg-surface-secondary py-3 pl-10 pr-10 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent-yellow focus:bg-surface-primary focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-primary hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-accent-yellow px-5 py-3 text-sm font-bold text-ink-primary hover:bg-[#CA9A06]"
          >
            Search
          </button>
        </form>

        {!searchQuery.trim() ? (
          <div className="mt-5 space-y-5">
            {recentSearches.length > 0 && (
              <div>
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Recent Searches
                  </p>
                  <button
                    type="button"
                    onClick={() => setRecentSearches(clearRecentSearches())}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Clear
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {recentSearches.map((term) => (
                    <div
                      key={term}
                      className="inline-flex items-center rounded-full border border-line bg-surface-secondary pl-3 pr-1.5 py-1 text-xs font-semibold text-ink-primary"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery(term);
                          submitSearchTerm(term);
                        }}
                        className="hover:text-[#B45309]"
                      >
                        {term}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove "${term}" from recent searches`}
                        onClick={() => setRecentSearches(removeRecentSearch(term))}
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
              <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                Popular Searches
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_SEARCH_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => submitSearchTerm(term)}
                    className="rounded-full border border-line bg-surface-secondary px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-accent-yellow hover:bg-accent-yellowLight"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            {searching ? (
              <p className="text-xs text-ink-secondary">Searching products...</p>
            ) : quickSuggestions.products.length === 0 &&
              quickSuggestions.brands.length === 0 &&
              quickSuggestions.categories.length === 0 &&
              quickSuggestions.flavours.length === 0 &&
              quickSuggestions.productTypes.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No instant matches. Press Search to view full search results and category suggestions.
              </p>
            ) : (
              <div className="space-y-4">
                {(quickSuggestions.categories.length > 0 ||
                  quickSuggestions.brands.length > 0 ||
                  quickSuggestions.flavours.length > 0 ||
                  quickSuggestions.productTypes.length > 0) && (
                  <div className="flex flex-wrap gap-2 border-b border-line pb-3">
                    {quickSuggestions.categories.map((c) => (
                      <Link
                        key={`nav-cat-${c.slug}`}
                        to={`/categories/${c.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full border border-accent-yellowSoft bg-accent-yellowLight px-2.5 py-1 text-[11px] font-semibold text-ink-primary"
                      >
                        <Tag className="h-3 w-3" aria-hidden="true" />
                        {c.name}
                      </Link>
                    ))}
                    {quickSuggestions.brands.map((b) => (
                      <Link
                        key={`nav-brand-${b.slug}`}
                        to={`/brands/${b.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="rounded-full border border-line bg-surface-secondary px-2.5 py-1 text-[11px] font-semibold text-ink-primary hover:border-accent-yellow"
                      >
                        {b.name}
                      </Link>
                    ))}
                    {quickSuggestions.flavours.map((f) => (
                      <button
                        key={`nav-flv-${f.flavour}`}
                        type="button"
                        onClick={() => submitSearchTerm(f.flavour)}
                        className="rounded-full border border-line bg-surface-primary px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-ink-primary hover:text-ink-primary"
                      >
                        Flavour: {f.flavour}
                      </button>
                    ))}
                    {quickSuggestions.productTypes.map((t) => (
                      <button
                        key={`nav-type-${t.type}`}
                        type="button"
                        onClick={() => submitSearchTerm(t.type)}
                        className="rounded-full border border-line bg-surface-primary px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-ink-primary hover:text-ink-primary"
                      >
                        Type: {t.type}
                      </button>
                    ))}
                  </div>
                )}

                {quickSuggestions.products.length > 0 && (
                  <ul className="divide-y divide-line">
                    {quickSuggestions.products.map((prod) => (
                      <li key={prod.slug}>
                        <Link
                          to={`/products/${prod.slug}`}
                          onClick={() => {
                            if (searchQuery.trim()) {
                              setRecentSearches(saveRecentSearch(searchQuery.trim()));
                            }
                            setSearchOpen(false);
                          }}
                          className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-secondary"
                        >
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-primary p-1">
                            <ProductImage
                              src={prod.image?.url}
                              alt={prod.name}
                              preset="thumb"
                              loading="eager"
                              compact
                              showFrame={false}
                              aspectRatio=""
                              width={96}
                              height={96}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold uppercase tracking-wider text-ink-secondary">
                              {prod.brandName} · {prod.categoryName}
                            </p>
                            <p className="truncate font-heading text-sm font-bold text-ink-primary">
                              {prod.name}
                            </p>
                          </div>
                          <span className="font-heading text-sm font-bold text-ink-primary">
                            {formatInr(prod.minPrice)}
                          </span>
                          <ArrowRight className="h-4 w-4 text-ink-secondary" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
