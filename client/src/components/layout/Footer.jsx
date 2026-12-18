import { Link } from 'react-router-dom';
import { clientEnv } from '@/config/env';

export default function Footer() {
  return (
    <footer className="bg-surface-dark text-surface-primary">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent-yellow font-heading text-sm font-bold text-ink-primary">
                AN
              </span>
              <p className="font-heading text-lg font-bold text-surface-primary">
                {clientEnv.appName}
              </p>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#D4D4D4]">
              Authentic multi-brand sports nutrition and daily wellness supplements. Always consult
              physical manufacturer packaging for official ingredients, FSSAI details, and directions.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xs font-bold uppercase tracking-widest text-accent-yellow">
              Shop Catalogue
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#D4D4D4]">
              <li>
                <Link to="/shop" className="hover:text-accent-yellow transition-colors">
                  Shop All Supplements
                </Link>
              </li>
              <li>
                <Link to="/categories" className="hover:text-accent-yellow transition-colors">
                  Product Categories
                </Link>
              </li>
              <li>
                <Link to="/brands" className="hover:text-accent-yellow transition-colors">
                  Brand Collections
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-accent-yellow transition-colors">
                  Search Catalogue
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xs font-bold uppercase tracking-widest text-accent-yellow">
              Account & Bag
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#D4D4D4]">
              <li>
                <Link to="/account" className="hover:text-accent-yellow transition-colors">
                  Customer Account
                </Link>
              </li>
              <li>
                <Link to="/account/orders" className="hover:text-accent-yellow transition-colors">
                  Order History
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-accent-yellow transition-colors">
                  Saved Wishlist
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-accent-yellow transition-colors">
                  Shopping Cart
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-accent-yellow transition-colors">
                  Login / Register
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xs font-bold uppercase tracking-widest text-accent-yellow">
              Support & Info
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#D4D4D4]">
              <li>
                <Link to="/about" className="hover:text-accent-yellow transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-accent-yellow transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-accent-yellow transition-colors">
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  to="/shipping-returns"
                  className="hover:text-accent-yellow transition-colors"
                >
                  Shipping &amp; Returns
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-accent-yellow transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-accent-yellow transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/15 pt-6 text-xs text-[#A3A3A3] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p>
            © {new Date().getFullYear()} {clientEnv.appName}. All rights reserved.
          </p>
          <p>
            Verify physical product labels for official FSSAI license details, allergen advisories,
            and serving guidance.
          </p>
        </div>
      </div>
    </footer>
  );
}
