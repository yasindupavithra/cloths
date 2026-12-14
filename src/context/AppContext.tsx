"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PublicUser, SellerShop, SizeLabel } from "@/types";

export interface CartItem {
  productId: string;
  title: string;
  brandName: string;
  imageUrl: string;
  priceLkr: number;
  size: SizeLabel;
  quantity: number;
}

interface AppContextValue {
  user: PublicUser | null;
  sellerShop: SellerShop | null;
  loadingAuth: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  updateQty: (productId: string, size: SizeLabel, qty: number) => void;
  removeFromCart: (productId: string, size: SizeLabel) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_KEY = "fiton_lk_cart_v1";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [sellerShop, setSellerShop] = useState<SellerShop | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          user: PublicUser | null;
          sellerShop: SellerShop | null;
        };
        setUser(data.user);
        setSellerShop(data.sellerShop);
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    try {
      const saved = localStorage.getItem(CART_KEY);
      if (saved) setCart(JSON.parse(saved) as CartItem[]);
    } catch {
      // ignore storage error
    }
  }, [refreshAuth]);

  const saveCart = (next: CartItem[]) => {
    setCart(next);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addToCart = (item: CartItem) => {
    const existing = cart.find((c) => c.productId === item.productId && c.size === item.size);
    if (existing) {
      saveCart(
        cart.map((c) =>
          c.productId === item.productId && c.size === item.size
            ? { ...c, quantity: c.quantity + item.quantity }
            : c
        )
      );
    } else {
      saveCart([...cart, item]);
    }
  };

  const updateQty = (productId: string, size: SizeLabel, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId, size);
      return;
    }
    saveCart(
      cart.map((c) => (c.productId === productId && c.size === size ? { ...c, quantity: qty } : c))
    );
  };

  const removeFromCart = (productId: string, size: SizeLabel) => {
    saveCart(cart.filter((c) => !(c.productId === productId && c.size === size)));
  };

  const clearCart = () => saveCart([]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setSellerShop(null);
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.priceLkr * i.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        sellerShop,
        loadingAuth,
        refreshAuth,
        logout,
        cart,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
