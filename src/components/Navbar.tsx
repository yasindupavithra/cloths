"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Camera,
  ShoppingBag,
  Ruler,
  Store,
  ShieldCheck,
  User as UserIcon,
  LogOut,
  Package,
} from "lucide-react";
import { useApp } from "@/context/AppContext";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cartCount, logout } = useApp();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const linkCls = (href: string) =>
    `text-sm font-medium transition-colors flex items-center gap-1.5 ${
      pathname === href
        ? "text-[#C85A32]"
        : "text-[#4A4742] hover:text-[#141413]"
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#E7E4DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-[#141413] text-white flex items-center justify-center font-editorial text-base font-bold">
              F
            </span>
            <span className="font-editorial text-xl font-bold tracking-tight text-[#141413]">
              FitOn<span className="text-[#C85A32]">.lk</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            <Link href="/" className={linkCls("/")}>
              Marketplace
            </Link>
            <Link href="/try-on" className={linkCls("/try-on")}>
              <Camera className="w-4 h-4" />
              AI Try-On Studio
            </Link>
            {user?.role === "seller" ? (
              <Link href="/seller" className={linkCls("/seller")}>
                <Store className="w-4 h-4" />
                Seller Portal
              </Link>
            ) : (
              <Link href="/auth?tab=seller" className={linkCls("/seller")}>
                <Store className="w-4 h-4" />
                Sell Your Brand
              </Link>
            )}
            {user?.role === "admin" && (
              <Link href="/admin" className={linkCls("/admin")}>
                <ShieldCheck className="w-4 h-4" />
                Super Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user?.role === "customer" && (
            <Link
              href="/profile"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              <Ruler className="w-3.5 h-3.5" />
              {user.measurements
                ? `${user.measurements.heightCm}cm · Chest ${user.measurements.chestCm}cm`
                : "Add Measurements"}
            </Link>
          )}

          {user && (
            <Link
              href="/orders"
              className="hidden sm:inline-flex items-center gap-1.5 text-sm text-[#4A4742] hover:text-[#141413] px-2 py-1"
              title="Orders"
            >
              <Package className="w-4 h-4" />
              <span className="hidden lg:inline">Orders</span>
            </Link>
          )}

          <Link
            href="/cart"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E7E4DC] bg-white hover:border-[#141413] transition-colors"
            aria-label="Shopping cart"
          >
            <ShoppingBag className="w-4 h-4 text-[#141413]" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#C85A32] text-white text-[11px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={
                  user.role === "admin"
                    ? "/admin"
                    : user.role === "seller"
                      ? "/seller"
                      : "/profile"
                }
                className="inline-flex items-center gap-2 pl-2.5 pr-3 py-1.5 rounded-full bg-[#141413] text-white text-xs font-medium hover:bg-[#2B2B28] transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span className="max-w-[90px] truncate">{user.name.split(" ")[0]}</span>
                <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-white/15">
                  {user.role}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                className="p-2 rounded-full text-[#66635E] hover:text-[#141413] hover:bg-black/5 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="px-4 py-2 rounded-full bg-[#141413] text-white text-sm font-medium hover:bg-[#C85A32] transition-colors"
            >
              Sign In / Fit Profile
            </Link>
          )}
        </div>
      </div>

      {/* Mobile quick nav */}
      <div className="md:hidden border-t border-[#E7E4DC] px-4 py-2 flex items-center justify-around text-xs font-medium bg-white">
        <Link href="/" className={linkCls("/")}>Shop</Link>
        <Link href="/try-on" className={linkCls("/try-on")}>AI Try-On</Link>
        {user?.role === "seller" ? (
          <Link href="/seller" className={linkCls("/seller")}>Seller</Link>
        ) : (
          <Link href="/auth?tab=seller" className={linkCls("/seller")}>Sell</Link>
        )}
        {user?.role === "admin" && (
          <Link href="/admin" className={linkCls("/admin")}>Admin</Link>
        )}
        {user && <Link href="/profile" className={linkCls("/profile")}>My Fit</Link>}
      </div>
    </header>
  );
}
