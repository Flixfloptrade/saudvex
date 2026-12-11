import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { BUSINESS } from '../../data/catalog.js';

const CartContext = createContext(null);
const KEY = 'sv-cart';

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(read);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {}
  }, [items]);

  const add = useCallback((product, qty = 1) => {
    setItems((prev) => {
      const q = Math.max(product.minQty || 1, Math.floor(qty) || 1);
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + q, unitPrice: product.price ?? i.unitPrice } : i));
      }
      return [
        ...prev,
        {
          id: product.id,
          slug: product.slug,
          metal: product.metal,
          form: product.form,
          name: product.name,
          image: product.image,
          purity: product.purity,
          weightG: product.weightG,
          premiumPct: product.premiumPct,
          minQty: product.minQty || 1,
          unitPrice: product.price || 0,
          qty: q,
        },
      ];
    });
  }, []);

  const setQty = useCallback((id, qty) => {
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: Math.max(i.minQty || 1, Math.floor(qty) || 1) } : i))
        .filter((i) => i.qty > 0)
    );
  }, []);

  const remove = useCallback((id) => setItems((prev) => prev.filter((i) => i.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const derived = useMemo(() => {
    const subtotal = items.reduce((s, i) => s + (Number(i.unitPrice) || 0) * i.qty, 0);
    const eligible = items
      .filter((i) => i.metal === 'gold' || i.metal === 'silver')
      .reduce((s, i) => s + (Number(i.unitPrice) || 0) * i.qty, 0);
    const count = items.reduce((s, i) => s + i.qty, 0);
    const weightG = items.reduce((s, i) => s + (Number(i.weightG) || 0) * i.qty, 0);
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      eligibleSubtotal: Math.round(eligible * 100) / 100,
      count,
      weightG: Math.round(weightG * 100) / 100,
      meetsMinimum: eligible >= BUSINESS.minOrderUsd,
      shortfall: Math.max(0, Math.round((BUSINESS.minOrderUsd - eligible) * 100) / 100),
    };
  }, [items]);

  const value = useMemo(
    () => ({ items, add, setQty, remove, clear, open, setOpen, ...derived, minimum: BUSINESS.minOrderUsd }),
    [items, add, setQty, remove, clear, open, derived]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
