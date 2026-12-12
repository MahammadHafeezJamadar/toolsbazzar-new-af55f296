import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { z } from "zod";

export type StoreCartLine = {
  productId: string;
  variantId: string | null;
  quantity: number;
};

const CART_STORAGE_KEY = "toolsbazzar_marketplace_cart_v1";
const cartLineSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable(),
  quantity: z.number().int().positive(),
});

type StoreCartContextValue = {
  items: StoreCartLine[];
  itemCount: number;
  addItem: (productId: string, variantId?: string | null) => void;
  setQuantity: (productId: string, variantId: string | null, quantity: number) => void;
  removeItem: (productId: string, variantId: string | null) => void;
  clearCart: () => void;
};

const StoreCartContext = createContext<StoreCartContextValue | null>(null);

const readStoredCart = (): StoreCartLine[] => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((candidate: unknown) => {
      const parsed = cartLineSchema.safeParse(candidate);
      if (!parsed.success) return [];
      const line = parsed.data;
      if (typeof line.productId !== "string" || typeof line.quantity !== "number") return [];
      const variantId = typeof line.variantId === "string" ? line.variantId : null;
      return [{ productId: line.productId, variantId, quantity: line.quantity }];
    });
  } catch {
    return [];
  }
};

export const StoreCartProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<StoreCartLine[]>(readStoredCart);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = useCallback((productId: string, variantId: string | null = null) => {
    setItems((current) => {
      const existing = current.find((item) => item.productId === productId && item.variantId === variantId);
      if (existing) {
        return current.map((item) => item === existing ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...current, { productId, variantId, quantity: 1 }];
    });
  }, []);

  const setQuantity = useCallback((productId: string, variantId: string | null, quantity: number) => {
    setItems((current) => quantity < 1
      ? current.filter((item) => item.productId !== productId || item.variantId !== variantId)
      : current.map((item) => item.productId === productId && item.variantId === variantId ? { ...item, quantity } : item));
  }, []);

  const removeItem = useCallback((productId: string, variantId: string | null) => {
    setItems((current) => current.filter((item) => item.productId !== productId || item.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const value = useMemo(() => ({ items, itemCount, addItem, setQuantity, removeItem, clearCart }), [items, itemCount, addItem, setQuantity, removeItem, clearCart]);

  return <StoreCartContext.Provider value={value}>{children}</StoreCartContext.Provider>;
};

export const useStoreCart = (): StoreCartContextValue => {
  const value = useContext(StoreCartContext);
  if (!value) throw new Error("useStoreCart must be used within StoreCartProvider");
  return value;
};