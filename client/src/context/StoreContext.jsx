import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPrimaryProductImage } from '@/utils/formatters';
import { StoreContext } from '@/context/storeContextValue';

const CART_STORAGE_KEY = 'aurea_cart_v1';
const WISHLIST_STORAGE_KEY = 'aurea_wishlist_v1';

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function sanitizeStoredCart(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of rawList) {
    if (!item?.productSlug || !item?.sku) continue;
    const key = `${item.productSlug}::${String(item.sku).toUpperCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const qty = Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1)));
    clean.push({
      key,
      productId: item.productId || item.productSlug,
      productSlug: item.productSlug,
      productName: item.productName || '',
      brandName: item.brandName || '',
      variantId: item.variantId || item.sku,
      sku: String(item.sku).toUpperCase(),
      flavour: item.flavour || '',
      sizeLabel: item.sizeLabel || '',
      priceInr: Number(item.priceInr || 0),
      mrpInr: Number(item.mrpInr || item.priceInr || 0),
      stock: Number(item.stock ?? 0),
      image: item.image || null,
      quantity: qty,
    });
  }
  return clean;
}

function sanitizeStoredWishlist(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of rawList) {
    if (!item?.slug || seen.has(item.slug)) continue;
    seen.add(item.slug);
    clean.push({
      _id: item._id || item.slug,
      slug: item.slug,
      name: item.name,
      brand: item.brand,
      category: item.category,
      isDetailsVerified: Boolean(item.isDetailsVerified),
      images: item.images || [],
      variants: item.variants || [],
    });
  }
  return clean;
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => sanitizeStoredCart(readStorage(CART_STORAGE_KEY, [])));
  const [wishlist, setWishlist] = useState(() =>
    sanitizeStoredWishlist(readStorage(WISHLIST_STORAGE_KEY, []))
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  const addToCart = useCallback(
    (product, variant, quantity = 1) => {
      const chosenVariant = variant || product?.variants?.[0];
      if (!product?.slug || !chosenVariant?.sku) {
        return { ok: false, error: 'Selected product variant is unavailable.' };
      }

      const maxStock = Math.max(0, Number(chosenVariant.stock ?? 0));
      if (maxStock <= 0) {
        return {
          ok: false,
          error: `${product.name} (${chosenVariant.flavour}) is currently out of stock.`,
        };
      }

      const requested = Math.max(1, Math.min(99, Math.floor(Number(quantity) || 1)));
      const normalizedSku = String(chosenVariant.sku).toUpperCase();
      const key = `${product.slug}::${normalizedSku}`;
      const existingItem = cart.find((item) => item.key === key);
      const currentQty = existingItem ? existingItem.quantity : 0;

      if (currentQty >= maxStock) {
        return {
          ok: false,
          error: `Maximum available stock (${maxStock}) for this variant is already in your cart.`,
        };
      }

      const nextQty = Math.min(currentQty + requested, maxStock);
      const image = getPrimaryProductImage(product, chosenVariant);

      setCart((prev) => {
        const idx = prev.findIndex((item) => item.key === key);
        if (idx >= 0) {
          return prev.map((item) =>
            item.key === key
              ? {
                  ...item,
                  priceInr: chosenVariant.priceInr,
                  mrpInr: chosenVariant.mrpInr,
                  stock: maxStock,
                  image,
                  quantity: Math.min(item.quantity + requested, maxStock),
                }
              : item
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product._id || product.slug,
            productSlug: product.slug,
            productName: product.name,
            brandName: product.brand?.name || '',
            variantId: chosenVariant._id ? String(chosenVariant._id) : normalizedSku,
            sku: normalizedSku,
            flavour: chosenVariant.flavour,
            sizeLabel: chosenVariant.sizeLabel,
            priceInr: Number(chosenVariant.priceInr || 0),
            mrpInr: Number(chosenVariant.mrpInr || chosenVariant.priceInr || 0),
            stock: maxStock,
            image,
            quantity: nextQty,
          },
        ];
      });

      return {
        ok: true,
        quantity: nextQty,
        capped: currentQty + requested > maxStock,
      };
    },
    [cart]
  );

  const updateCartQuantity = useCallback((key, quantity) => {
    const parsed = Math.floor(Number(quantity) || 0);
    if (parsed <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        const cap = Math.max(1, Number(item.stock ?? 99));
        return item.key === key ? { ...item, quantity: Math.min(parsed, cap) } : item;
      })
    );
  }, []);

  const removeFromCart = useCallback((key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const reconcileValidatedCart = useCallback((validatedItems = []) => {
    const mapByKey = new Map(validatedItems.map((v) => [v.key, v]));
    setCart((prev) =>
      prev.map((item) => {
        const serverItem = mapByKey.get(item.key);
        if (!serverItem || serverItem.status === 'unavailable') {
          return item;
        }
        return {
          ...item,
          productId: serverItem.productId || item.productId,
          productName: serverItem.productName || item.productName,
          brandName: serverItem.brandName ?? item.brandName,
          variantId: serverItem.variantId || item.variantId,
          flavour: serverItem.flavour || item.flavour,
          sizeLabel: serverItem.sizeLabel || item.sizeLabel,
          priceInr: serverItem.priceInr,
          mrpInr: serverItem.mrpInr,
          stock: serverItem.availableStock,
          image: serverItem.image || item.image,
          quantity:
            serverItem.availableStock > 0
              ? Math.min(item.quantity, serverItem.availableStock)
              : item.quantity,
        };
      })
    );
  }, []);

  const toggleWishlist = useCallback((product) => {
    if (!product?.slug) return false;
    let added = false;
    setWishlist((prev) => {
      const exists = prev.some((item) => item.slug === product.slug);
      if (exists) {
        added = false;
        return prev.filter((item) => item.slug !== product.slug);
      }
      added = true;
      return [
        ...prev,
        {
          _id: product._id || product.slug,
          slug: product.slug,
          name: product.name,
          brand: product.brand,
          category: product.category,
          isDetailsVerified: Boolean(product.isDetailsVerified),
          images: product.images,
          variants: product.variants,
        },
      ];
    });
    return added;
  }, []);

  const removeFromWishlist = useCallback((slug) => {
    setWishlist((prev) => prev.filter((item) => item.slug !== slug));
  }, []);

  const reconcileValidatedWishlist = useCallback((validProducts = []) => {
    setWishlist(sanitizeStoredWishlist(validProducts));
  }, []);

  const replaceCartFromServer = useCallback((serverItems = []) => {
    const mapped = (serverItems || [])
      .filter((srv) => srv.validQuantity > 0)
      .map((srv) => ({
        key: srv.key,
        productId: srv.productId,
        productSlug: srv.productSlug,
        productName: srv.productName,
        brandName: srv.brandName || '',
        variantId: srv.variantId || srv.sku,
        sku: srv.sku,
        flavour: srv.flavour,
        sizeLabel: srv.sizeLabel,
        priceInr: Number(srv.priceInr || 0),
        mrpInr: Number(srv.mrpInr || srv.priceInr || 0),
        stock: Number(srv.availableStock ?? srv.stock ?? 0),
        image: srv.image || null,
        quantity: Number(srv.validQuantity),
      }));
    setCart(sanitizeStoredCart(mapped));
  }, []);

  const moveWishlistToCart = useCallback(
    (product, chosenVariant) => {
      const result = addToCart(product, chosenVariant || product?.variants?.[0], 1);
      if (result.ok) {
        removeFromWishlist(product.slug);
      }
      return result;
    },
    [addToCart, removeFromWishlist]
  );

  const isWishlisted = useCallback(
    (slug) => wishlist.some((item) => item.slug === slug),
    [wishlist]
  );

  const value = useMemo(() => {
    const cartSubtotal = cart.reduce(
      (sum, item) => sum + Number(item.priceInr || 0) * item.quantity,
      0
    );
    const cartMrpTotal = cart.reduce(
      (sum, item) =>
        sum + Math.max(Number(item.priceInr || 0), Number(item.mrpInr || 0)) * item.quantity,
      0
    );

    return {
      cart,
      wishlist,
      cartCount: cart.reduce((sum, item) => sum + item.quantity, 0),
      wishlistCount: wishlist.length,
      cartSubtotal,
      cartMrpTotal,
      cartTotalSavings: Math.max(0, cartMrpTotal - cartSubtotal),
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      reconcileValidatedCart,
      replaceCartFromServer,
      toggleWishlist,
      removeFromWishlist,
      reconcileValidatedWishlist,
      moveWishlistToCart,
      isWishlisted,
    };
  }, [
    cart,
    wishlist,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    reconcileValidatedCart,
    replaceCartFromServer,
    toggleWishlist,
    removeFromWishlist,
    reconcileValidatedWishlist,
    moveWishlistToCart,
    isWishlisted,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
