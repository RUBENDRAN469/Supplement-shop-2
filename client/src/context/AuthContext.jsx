import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from '@/context/authContextValue';
import { useStore } from '@/hooks/useStore';
import {
  ensureCsrfToken,
  fetchCurrentSession,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
} from '@/services/authService';
import { saveAuthenticatedCart, saveAuthenticatedWishlist } from '@/services/cartService';

export function AuthProvider({ children }) {
  const {
    cart,
    wishlist,
    replaceCartFromServer,
    reconcileValidatedWishlist,
  } = useStore();

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncNotices, setSyncNotices] = useState([]);

  const lastSyncedCartSigRef = useRef('');
  const lastSyncedWishlistSigRef = useRef('');

  const hydrateFromAuthResponse = useCallback(
    (data) => {
      if (data?.user) {
        setUser(data.user);
      }
      if (data?.cart?.items) {
        const nextCartSig = data.cart.items
          .filter((i) => i.validQuantity > 0)
          .map((i) => `${i.key}:${i.validQuantity}`)
          .join('|');
        lastSyncedCartSigRef.current = nextCartSig;
        replaceCartFromServer(data.cart.items);
      }
      if (data?.wishlist?.items) {
        const nextWishSig = data.wishlist.items.map((w) => w.slug).join('|');
        lastSyncedWishlistSigRef.current = nextWishSig;
        reconcileValidatedWishlist(data.wishlist.items);
      }
      if (Array.isArray(data?.syncNotices) && data.syncNotices.length > 0) {
        setSyncNotices(data.syncNotices);
      }
    },
    [replaceCartFromServer, reconcileValidatedWishlist]
  );

  // Restore HttpOnly cookie session on page refresh & ensure CSRF token exists
  useEffect(() => {
    let active = true;
    ensureCsrfToken().catch(() => {});

    fetchCurrentSession()
      .then((sessionData) => {
        if (!active) return;
        hydrateFromAuthResponse(sessionData);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hydrateFromAuthResponse]);

  // Persist local cart changes to server while signed in
  const cartSignature = cart.map((c) => `${c.key}:${c.quantity}`).join('|');
  useEffect(() => {
    if (!user || authLoading) return undefined;
    if (cartSignature === lastSyncedCartSigRef.current) return undefined;

    const timer = window.setTimeout(() => {
      lastSyncedCartSigRef.current = cartSignature;
      saveAuthenticatedCart(cart).catch(() => {});
    }, 220);

    return () => window.clearTimeout(timer);
  }, [user, authLoading, cart, cartSignature]);

  // Persist local wishlist changes to server while signed in
  const wishlistSignature = wishlist.map((w) => w.slug).join('|');
  useEffect(() => {
    if (!user || authLoading) return undefined;
    if (wishlistSignature === lastSyncedWishlistSigRef.current) return undefined;

    const timer = window.setTimeout(() => {
      lastSyncedWishlistSigRef.current = wishlistSignature;
      saveAuthenticatedWishlist(wishlist).catch(() => {});
    }, 220);

    return () => window.clearTimeout(timer);
  }, [user, authLoading, wishlist, wishlistSignature]);

  const register = useCallback(
    async ({ name, email, phone, password }) => {
      await ensureCsrfToken().catch(() => {});
      const guestCart = cart.map((i) => ({
        productId: i.productId || i.productSlug,
        productSlug: i.productSlug,
        sku: i.sku,
        quantity: i.quantity,
      }));
      const guestWishlist = wishlist.map((w) => ({
        productId: w._id || w.slug,
        slug: w.slug,
      }));

      const data = await registerCustomer({
        name,
        email,
        phone,
        password,
        guestCart,
        guestWishlist,
      });
      hydrateFromAuthResponse(data);
      return data;
    },
    [cart, wishlist, hydrateFromAuthResponse]
  );

  const login = useCallback(
    async ({ email, password }) => {
      await ensureCsrfToken().catch(() => {});
      const guestCart = cart.map((i) => ({
        productId: i.productId || i.productSlug,
        productSlug: i.productSlug,
        sku: i.sku,
        quantity: i.quantity,
      }));
      const guestWishlist = wishlist.map((w) => ({
        productId: w._id || w.slug,
        slug: w.slug,
      }));

      const data = await loginCustomer({
        email,
        password,
        guestCart,
        guestWishlist,
      });
      hydrateFromAuthResponse(data);
      return data;
    },
    [cart, wishlist, hydrateFromAuthResponse]
  );

  const logout = useCallback(async () => {
    try {
      await ensureCsrfToken().catch(() => {});
      await logoutCustomer();
    } finally {
      lastSyncedCartSigRef.current = '';
      lastSyncedWishlistSigRef.current = '';
      setUser(null);
      setSyncNotices([]);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const data = await fetchCurrentSession();
    hydrateFromAuthResponse(data);
    return data;
  }, [hydrateFromAuthResponse]);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const clearSyncNotices = useCallback(() => {
    setSyncNotices([]);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      authLoading,
      syncNotices,
      clearSyncNotices,
      login,
      register,
      logout,
      refreshSession,
      updateUser,
    }),
    [
      user,
      authLoading,
      syncNotices,
      clearSyncNotices,
      login,
      register,
      logout,
      refreshSession,
      updateUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
