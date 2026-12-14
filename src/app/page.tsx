"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Search,
  Sparkles,
  Ruler,
  Store,
  ArrowRight,
  CheckCircle2,
  Heart,
  UserCheck,
} from "lucide-react";
import type { Product, ProductCategory } from "@/types";
import { useApp } from "@/context/AppContext";
import { analyzeBodySilhouette, cmToFtIn, formatLkr, recommendProductFit } from "@/lib/fit-engine";

const CATEGORIES: Array<{ value: ProductCategory | "all"; label: string }> = [
  { value: "all", label: "All Unisex" },
  { value: "t-shirts", label: "Oversized Tees" },
  { value: "polos", label: "Knitted Polos" },
  { value: "shirts", label: "Linen Shirts" },
  { value: "co-ords", label: "Zip Overshirts" },
  { value: "hoodies", label: "Hoodies" },
  { value: "jackets", label: "Jackets & Varsity" },
  { value: "trousers", label: "Cargos & Trousers" },
  { value: "denim", label: "Denim & Jeans" },
  { value: "shorts", label: "Shorts" },
  { value: "gym-wear", label: "Gym Wear" },
  { value: "kurta-tunics", label: "Kurta & Heritage" },
];

export default function StorefrontPage() {
  const { user } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<Array<{ id: string; brandName: string; city: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProductCategory | "all">("all");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [onlyGreatFit, setOnlyGreatFit] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<"featured" | "fit" | "price_asc" | "price_desc">("featured");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("fiton_lk_wishlist");
      if (saved) setWishlist(JSON.parse(saved) as string[]);
    } catch {
      // ignore
    }
  }, []);

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem("fiton_lk_wishlist", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const userSilhouette = useMemo(
    () => (user?.measurements ? analyzeBodySilhouette(user.measurements) : null),
    [user]
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/products", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as {
            products: Product[];
            brands: Array<{ id: string; brandName: string; city: string }>;
          };
          setProducts(data.products);
          setBrands(data.brands);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const enrichedProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (category !== "all" && p.category !== category) return false;
        if (selectedBrand !== "all" && p.sellerId !== selectedBrand) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          const match =
            p.title.toLowerCase().includes(q) ||
            p.brandName.toLowerCase().includes(q) ||
            p.fabric.toLowerCase().includes(q) ||
            p.colorName.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .map((p) => {
        const fit = user?.measurements
          ? recommendProductFit(user.measurements, p.sizes, p.category)
          : null;
        return { product: p, fit };
      })
      .filter((entry) => {
        if (onlyWishlist && !wishlist.includes(entry.product.id)) return false;
        if (!onlyGreatFit || !entry.fit) return true;
        return entry.fit.bestScore >= 85;
      })
      .sort((a, b) => {
        if (sortBy === "price_asc") return a.product.priceLkr - b.product.priceLkr;
        if (sortBy === "price_desc") return b.product.priceLkr - a.product.priceLkr;
        if (sortBy === "fit") return (b.fit?.bestScore ?? 0) - (a.fit?.bestScore ?? 0);
        return (b.product.featured ? 1 : 0) - (a.product.featured ? 1 : 0);
      });
  }, [products, category, selectedBrand, query, user, onlyGreatFit, onlyWishlist, wishlist, sortBy]);

  return (
    <div>
      {/* Editorial Hero */}
      <section className="border-b border-[#E7E4DC] bg-gradient-to-br from-[#FAF9F6] via-[#F4EFE6] to-[#EDE5D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-[#E7E4DC] text-xs font-semibold text-[#C85A32]">
              <Sparkles className="w-3.5 h-3.5" />
              Sri Lanka&apos;s Multi-Vendor AI Fashion Marketplace
            </div>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#141413] leading-[1.08]">
              Shop Local Unisex Brands.{" "}
              <span className="text-[#C85A32]">Try On Live with Your Exact Measurements.</span>
            </h1>
            <p className="text-base sm:text-lg text-[#4A4742] max-w-2xl leading-relaxed">
              Save your shoulder, chest, waist, arm length, and height once. Every Sri Lankan brand
              on FitOn.lk lists exact garment measurements so you see your exact fit score and
              preview it on camera before ordering.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/try-on"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#C85A32] transition-colors"
              >
                <Camera className="w-4 h-4" />
                Open AI Camera Try-On
              </Link>
              {!user ? (
                <Link
                  href="/auth"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#D8D4C9] text-[#141413] text-sm font-semibold hover:border-[#141413] transition-colors"
                >
                  <Ruler className="w-4 h-4 text-[#C85A32]" />
                  Save My Body Measurements
                </Link>
              ) : (
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#D8D4C9] text-[#141413] text-sm font-semibold hover:border-[#141413] transition-colors"
                >
                  <Ruler className="w-4 h-4 text-emerald-700" />
                  Edit My Fit Profile
                </Link>
              )}
              <Link
                href="/auth?tab=seller"
                className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#4A4742] hover:text-[#141413]"
              >
                <Store className="w-4 h-4" />
                Sell Your Brand
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white border border-[#E7E4DC] p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#66635E]">
                  How FitOn.lk Works
                </span>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  Hybrid AR + AI
                </span>
              </div>
              <div className="space-y-3">
                {[
                  {
                    n: "01",
                    title: "Register with Exact Measurements",
                    desc: "Add your height, shoulder, chest, waist & sleeve once.",
                  },
                  {
                    n: "02",
                    title: "Every Brand Lists Exact Size Specs",
                    desc: "Compare your body cm against each brand's S–XXL chart.",
                  },
                  {
                    n: "03",
                    title: "Live Camera AR + Realistic AI Fit-On",
                    desc: "Stand in front of your camera to see live fit & generate AI try-on.",
                  },
                ].map((step) => (
                  <div
                    key={step.n}
                    className="flex items-start gap-3 p-3 rounded-xl bg-[#FAF9F6] border border-[#EFECE4]"
                  >
                    <span className="font-editorial text-lg font-bold text-[#C85A32]">
                      {step.n}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#141413]">{step.title}</div>
                      <div className="text-xs text-[#66635E]">{step.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MIREO Featured Brand Lookbook Drop */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="rounded-3xl bg-[#111111] text-white overflow-hidden border border-[#262626] shadow-lg">
          <div className="grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-bold tracking-wider uppercase text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" /> New Drop · Featured Brand
                </span>
                <h2 className="font-editorial text-3xl sm:text-4xl font-bold tracking-tight">
                  MIREO — Wear The Better You
                </h2>
                <p className="text-sm text-white/75 leading-relaxed">
                  Heavyweight oversized tees, wide-leg utility cargos, athletic gym wear, and
                  streetwear essentials — all with exact XS–XXL measurements ready for AI Camera
                  Try-On.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrand("sel_mireo");
                    setCategory("all");
                  }}
                  className="px-5 py-2.5 rounded-full bg-white text-[#111111] text-xs font-bold hover:bg-[#C85A32] hover:text-white transition-colors"
                >
                  Shop MIREO Collection
                </button>
                <Link
                  href="/try-on?productId=prd_mireo_1"
                  className="px-5 py-2.5 rounded-full bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/20 transition-colors inline-flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" /> Try On MIREO Live
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7 grid grid-cols-3 gap-1.5 p-2 bg-[#0B0B0B]">
              <img
                src="/images/mireo/campaign-1.jpg"
                alt="MIREO Streetwear Collection"
                className="w-full h-48 sm:h-64 object-cover rounded-2xl"
              />
              <img
                src="/images/mireo/gym-wear.jpg"
                alt="MIREO Gym Wear Collection"
                className="w-full h-48 sm:h-64 object-cover rounded-2xl"
              />
              <img
                src="/images/mireo/lookbook.jpg"
                alt="MIREO Brand Lookbook"
                className="w-full h-48 sm:h-64 object-cover rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Personal Body Silhouette Merchandising Bar */}
      {user?.measurements && userSilhouette && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <UserCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
              <div className="text-xs text-emerald-950">
                <span className="font-bold">
                  Your Silhouette: {userSilhouette.type} ({cmToFtIn(user.measurements.heightCm)} ·{" "}
                  {user.measurements.weightKg}kg)
                </span>
                <span className="hidden sm:inline mx-2 text-emerald-700/60">|</span>
                <span className="block sm:inline text-emerald-900/85">{userSilhouette.advice}</span>
              </div>
            </div>
            <Link
              href="/profile"
              className="shrink-0 text-xs font-bold text-emerald-800 underline hover:text-[#C85A32]"
            >
              Adjust Profile
            </Link>
          </div>
        </section>
      )}

      {/* Filters & Search */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7A766F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search unisex tees, linen shirts, hoodies, brands..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="px-3.5 py-2 rounded-full bg-white border border-[#D8D4C9] text-sm font-medium focus:outline-none focus:border-[#C85A32]"
            >
              <option value="all">All Sri Lankan Brands ({brands.length})</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brandName} · {b.city}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "featured" | "fit" | "price_asc" | "price_desc")
              }
              className="px-3.5 py-2 rounded-full bg-white border border-[#D8D4C9] text-sm font-medium focus:outline-none focus:border-[#C85A32]"
            >
              <option value="featured">Sort: Featured</option>
              {user?.measurements && <option value="fit">Sort: Best Fit Match %</option>}
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>

            <button
              type="button"
              onClick={() => setOnlyWishlist((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                onlyWishlist
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-white text-[#4A4742] border-[#D8D4C9] hover:border-[#141413]"
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${onlyWishlist ? "fill-white" : ""}`} />
              Saved ({wishlist.length})
            </button>

            {user?.measurements && (
              <button
                onClick={() => setOnlyGreatFit((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  onlyGreatFit
                    ? "bg-emerald-700 text-white border-emerald-700"
                    : "bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Best Fit Only (85%+)
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                category === c.value
                  ? "bg-[#141413] text-white"
                  : "bg-white text-[#4A4742] border border-[#E7E4DC] hover:border-[#141413]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-96 rounded-2xl bg-white border border-[#E7E4DC] animate-pulse"
              />
            ))}
          </div>
        ) : enrichedProducts.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#E7E4DC]">
            <p className="text-base font-semibold text-[#141413]">No matching garments found</p>
            <p className="text-sm text-[#66635E] mt-1">
              Try clearing your search or selecting another brand or category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {enrichedProducts.map(({ product, fit }) => (
              <div
                key={product.id}
                className="group rounded-2xl bg-white border border-[#E7E4DC] overflow-hidden hover:shadow-md hover:border-[#D0CBC0] transition-all flex flex-col"
              >
                <Link
                  href={`/products/${product.id}`}
                  className={`relative aspect-[4/4.3] bg-[#F5F2EB] flex items-center justify-center overflow-hidden ${
                    product.imageUrl.startsWith("/images/") ? "p-0" : "p-6"
                  }`}
                >
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className={`w-full h-full group-hover:scale-105 transition-transform duration-300 ${
                      product.imageUrl.startsWith("/images/") ? "object-cover" : "object-contain"
                    }`}
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-[11px] font-semibold text-[#141413] border border-[#E7E4DC]">
                    {product.brandName}
                  </span>
                  {fit && (
                    <span className="absolute top-3 right-12 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-bold shadow-sm">
                      {fit.bestScore}% Fit · {fit.recommendedSize}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      toggleWishlist(product.id);
                    }}
                    className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white/95 border border-[#E7E4DC] flex items-center justify-center hover:scale-110 transition-transform"
                    aria-label="Save garment"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        wishlist.includes(product.id)
                          ? "fill-rose-500 text-rose-500"
                          : "text-[#66635E]"
                      }`}
                    />
                  </button>
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#66635E] uppercase tracking-wider">
                      <span>{product.category.replace("-", " ")}</span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: product.colorHex }}
                        />
                        {product.colorName}
                      </span>
                    </div>
                    <Link
                      href={`/products/${product.id}`}
                      className="block mt-1 font-semibold text-sm text-[#141413] group-hover:text-[#C85A32] transition-colors line-clamp-2"
                    >
                      {product.title}
                    </Link>
                    <p className="text-xs text-[#66635E] mt-1 line-clamp-1">{product.fabric}</p>
                  </div>

                  <div className="pt-2 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-[#141413]">
                      {formatLkr(product.priceLkr)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/try-on?productId=${product.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FAF9F6] border border-[#D8D4C9] text-xs font-semibold text-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
                        title="Try on with camera"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Try On
                      </Link>
                      <Link
                        href={`/products/${product.id}`}
                        className="px-3 py-1.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#C85A32] transition-colors"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
