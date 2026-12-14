"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Camera,
  ShoppingBag,
  Ruler,
  Store,
  Check,
  ArrowLeft,
  Sparkles,
  Layers,
  Scale,
  Droplets,
} from "lucide-react";
import type { Product, SellerShop, SizeLabel } from "@/types";
import { useApp } from "@/context/AppContext";
import { formatLkr, recommendProductFit } from "@/lib/fit-engine";
import { FitBreakdownCard } from "@/components/FitBreakdownCard";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, addToCart } = useApp();

  const [product, setProduct] = useState<Product | null>(null);
  const [seller, setSeller] = useState<SellerShop | null>(null);
  const [outfitPairings, setOutfitPairings] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState<SizeLabel>("M");
  const [addedToast, setAddedToast] = useState(false);
  const [outfitAdded, setOutfitAdded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/products/${params.id}`, { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as {
            product: Product;
            seller: SellerShop | null;
            outfitPairings?: Product[];
          };
          setProduct(data.product);
          setSeller(data.seller);
          setOutfitPairings(data.outfitPairings || []);
          if (data.product.sizes.length) {
            setSelectedSize(data.product.sizes[Math.min(2, data.product.sizes.length - 1)].size);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [params.id]);

  const physics = useMemo(() => {
    if (!product) return undefined;
    const isCotton = product.fabric.toLowerCase().includes("cotton");
    const isStretch =
      product.fabric.toLowerCase().includes("stretch") ||
      product.category === "gym-wear" ||
      product.category === "polos";
    return {
      stretchLevel: product.stretchLevel || (isStretch ? "high" : isCotton ? "slight" : "none"),
      garmentCut:
        product.garmentCut ||
        (product.title.toLowerCase().includes("oversized") ||
        product.title.toLowerCase().includes("boxy")
          ? "oversized"
          : "regular"),
      shrinkagePct: product.shrinkagePct ?? (isCotton ? 2 : 0),
    } as const;
  }, [product]);

  const recommendation = useMemo(() => {
    if (!product || !user?.measurements) return null;
    return recommendProductFit(user.measurements, product.sizes, product.category, physics);
  }, [product, user, physics]);

  useEffect(() => {
    if (recommendation) {
      setSelectedSize(recommendation.recommendedSize);
    }
  }, [recommendation]);

  // Adjacent Size Comparison (e.g. Recommended M vs L)
  const sizeComparison = useMemo(() => {
    if (!product || !recommendation) return null;
    const idx = product.sizes.findIndex((s) => s.size === selectedSize);
    if (idx === -1) return null;
    const altIdx = idx < product.sizes.length - 1 ? idx + 1 : Math.max(0, idx - 1);
    if (altIdx === idx) return null;
    const currentSpec = product.sizes[idx];
    const altSpec = product.sizes[altIdx];
    const currentRep = recommendation.allSizes.find((r) => r.size === currentSpec.size);
    const altRep = recommendation.allSizes.find((r) => r.size === altSpec.size);
    if (!currentRep || !altRep) return null;
    return { currentSpec, altSpec, currentRep, altRep };
  }, [product, recommendation, selectedSize]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#66635E]">
        Loading garment &amp; measurement matrix...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-semibold">Garment not found.</p>
        <Link href="/" className="text-sm text-[#C85A32] underline">
          Return to Marketplace
        </Link>
      </div>
    );
  }

  const activeSizeReport = recommendation?.allSizes.find((s) => s.size === selectedSize) || null;
  const activeSizeSpec = product.sizes.find((s) => s.size === selectedSize);
  const isBottom =
    product.category === "trousers" ||
    product.category === "shorts" ||
    product.category === "denim";

  const handleAddToCart = () => {
    addToCart({
      productId: product.id,
      title: product.title,
      brandName: product.brandName,
      imageUrl: product.imageUrl,
      priceLkr: product.priceLkr,
      size: selectedSize,
      quantity: 1,
    });
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2200);
  };

  const handleAddCompleteOutfit = (pair: Product) => {
    const pairSize: SizeLabel = user?.measurements
      ? recommendProductFit(user.measurements, pair.sizes, pair.category).recommendedSize
      : selectedSize;
    addToCart({
      productId: product.id,
      title: product.title,
      brandName: product.brandName,
      imageUrl: product.imageUrl,
      priceLkr: product.priceLkr,
      size: selectedSize,
      quantity: 1,
    });
    addToCart({
      productId: pair.id,
      title: pair.title,
      brandName: pair.brandName,
      imageUrl: pair.imageUrl,
      priceLkr: pair.priceLkr,
      size: pairSize,
      quantity: 1,
    });
    setOutfitAdded(true);
    setTimeout(() => setOutfitAdded(false), 2400);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-[#66635E] hover:text-[#141413]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </Link>

      <div className="grid lg:grid-cols-12 gap-10">
        {/* Left: Visual */}
        <div className="lg:col-span-5 space-y-4">
          <div
            className={`aspect-[4/4.6] rounded-3xl bg-[#F5F2EB] border border-[#E7E4DC] flex items-center justify-center relative overflow-hidden ${
              product.imageUrl.startsWith("/images/") ? "p-0" : "p-8"
            }`}
          >
            <img
              src={product.imageUrl}
              alt={product.title}
              className={`w-full h-full ${
                product.imageUrl.startsWith("/images/") ? "object-cover" : "object-contain"
              }`}
            />
            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-xs font-semibold border border-[#E7E4DC]">
              <Store className="w-3.5 h-3.5 text-[#C85A32]" />
              {product.brandName} {seller?.city ? `· ${seller.city}` : ""}
            </span>
          </div>

          <Link
            href={`/try-on?productId=${product.id}&size=${selectedSize}`}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#141413] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#C85A32] transition-colors"
          >
            <Camera className="w-4 h-4" />
            Try On Size {selectedSize} in 33-Point AI Mirror
          </Link>

          {/* Fabric & Garment Engineering Card */}
          {physics && (
            <div className="rounded-2xl bg-white border border-[#E7E4DC] p-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-[#FAF9F6]">
                <div className="text-[10px] uppercase text-[#66635E] font-semibold">Cut</div>
                <div className="font-bold capitalize text-[#141413] mt-0.5">
                  {physics.garmentCut}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#FAF9F6]">
                <div className="text-[10px] uppercase text-[#66635E] font-semibold">Stretch</div>
                <div className="font-bold capitalize text-[#141413] mt-0.5">
                  {physics.stretchLevel}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#FAF9F6]">
                <div className="text-[10px] uppercase text-[#66635E] font-semibold flex items-center justify-center gap-1">
                  <Droplets className="w-3 h-3 text-sky-600" /> Wash Shrink
                </div>
                <div className="font-bold text-[#141413] mt-0.5">
                  {physics.shrinkagePct ? `~${physics.shrinkagePct}% Factored` : "Pre-Shrunk"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Info, Smart Fit, Size Selector */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#66635E]">
              <span>Unisex · {product.category.replace("-", " ")}</span>
              <span>·</span>
              <span>{product.fabric}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#141413] mt-1">
              {product.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-bold text-[#141413]">
                {formatLkr(product.priceLkr)}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-white border border-[#E7E4DC]">
                <span
                  className="w-3 h-3 rounded-full border border-black/20"
                  style={{ backgroundColor: product.colorHex }}
                />
                {product.colorName}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Check className="w-3 h-3" /> Verified True-to-Size Spec
              </span>
            </div>
            <p className="mt-3 text-sm text-[#4A4742] leading-relaxed">{product.description}</p>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#141413]">
                Select Size
              </span>
              {recommendation && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Recommended: Size {recommendation.recommendedSize} ({recommendation.bestScore}%
                  Match)
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => {
                const isBest = recommendation?.recommendedSize === s.size;
                const isSelected = selectedSize === s.size;
                const outOfStock = s.stock <= 0;
                return (
                  <button
                    key={s.size}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setSelectedSize(s.size)}
                    className={`relative min-w-[60px] py-2.5 px-4 rounded-xl text-sm font-bold border transition-all ${
                      isSelected
                        ? "bg-[#141413] text-white border-[#141413]"
                        : outOfStock
                          ? "bg-[#F5F2EB] text-[#B0ACA3] border-[#E7E4DC] cursor-not-allowed line-through"
                          : "bg-white text-[#141413] border-[#D8D4C9] hover:border-[#141413]"
                    }`}
                  >
                    {s.size}
                    {isBest && !outOfStock && (
                      <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">
                        FIT
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {activeSizeSpec && (
              <p className="text-xs text-[#66635E]">
                In stock: <strong>{activeSizeSpec.stock}</strong> pieces available in Size{" "}
                {activeSizeSpec.size}
              </p>
            )}
          </div>

          {/* Smart Fit Breakdown or CTA */}
          {activeSizeReport ? (
            <div className="space-y-4">
              <FitBreakdownCard
                report={activeSizeReport}
                isRecommended={recommendation?.recommendedSize === selectedSize}
              />

              {/* Direct Adjacent Size Comparison (e.g. M vs L) */}
              {sizeComparison && (
                <div className="rounded-2xl border border-[#E7E4DC] bg-[#FAF9F6] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#141413]">
                    <span className="flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-[#C85A32]" />
                      Between Sizes? Compare {sizeComparison.currentSpec.size} vs{" "}
                      {sizeComparison.altSpec.size}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSize(sizeComparison.altSpec.size)}
                      className="text-[#C85A32] underline font-semibold"
                    >
                      Switch to {sizeComparison.altSpec.size}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-white border border-[#141413]">
                      <div className="flex justify-between font-bold">
                        <span>Size {sizeComparison.currentSpec.size} (Selected)</span>
                        <span className="text-emerald-700">
                          {sizeComparison.currentRep.matchScore}%
                        </span>
                      </div>
                      <div className="text-[11px] text-[#66635E] mt-1">
                        {!isBottom
                          ? `Chest ${sizeComparison.currentSpec.chestCm}cm · Shoulder ${sizeComparison.currentSpec.shoulderCm}cm · Length ${sizeComparison.currentSpec.lengthCm}cm`
                          : `Waist ${sizeComparison.currentSpec.waistCm}cm · Length ${sizeComparison.currentSpec.lengthCm}cm`}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-white border border-[#E7E4DC]">
                      <div className="flex justify-between font-bold">
                        <span>Size {sizeComparison.altSpec.size}</span>
                        <span className="text-[#66635E]">{sizeComparison.altRep.matchScore}%</span>
                      </div>
                      <div className="text-[11px] text-[#66635E] mt-1">
                        {!isBottom
                          ? `Chest ${sizeComparison.altSpec.chestCm}cm · Shoulder ${sizeComparison.altSpec.shoulderCm}cm · Length ${sizeComparison.altSpec.lengthCm}cm`
                          : `Waist ${sizeComparison.altSpec.waistCm}cm · Length ${sizeComparison.altSpec.lengthCm}cm`}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#C85A32]/50 bg-amber-50/50 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Ruler className="w-5 h-5 text-[#C85A32] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#141413]">
                    Unlock Your Exact Fit Match Score (Even Without a Tape Measure!)
                  </div>
                  <p className="text-xs text-[#66635E] mt-0.5">
                    Sign in with our 5-second No-Tape Estimator or exact cm measurements to see how
                    Size {selectedSize} fits your body.
                  </p>
                </div>
              </div>
              <Link
                href="/auth"
                className="shrink-0 px-4 py-2 rounded-full bg-[#C85A32] text-white text-xs font-semibold hover:bg-[#A64623]"
              >
                Set My Fit Profile
              </Link>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!activeSizeSpec || activeSizeSpec.stock <= 0}
              className="flex-1 min-w-[200px] py-3.5 px-6 rounded-full bg-[#C85A32] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#A64623] transition-colors disabled:opacity-50"
            >
              {addedToast ? (
                <>
                  <Check className="w-4 h-4" /> Added to Bag!
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" /> Add to Bag — {formatLkr(product.priceLkr)}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                handleAddToCart();
                router.push("/cart");
              }}
              disabled={!activeSizeSpec || activeSizeSpec.stock <= 0}
              className="px-6 py-3.5 rounded-full border border-[#141413] text-[#141413] text-sm font-semibold hover:bg-[#141413] hover:text-white transition-colors"
            >
              Buy Now
            </button>
          </div>

          {/* Exact Brand Measurement Table */}
          <div className="rounded-2xl border border-[#E7E4DC] bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E7E4DC] bg-[#FAF9F6] flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#141413]">
                Exact Garment Measurements Provided by {product.brandName} (cm)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF9F6] text-[#66635E] border-b border-[#E7E4DC]">
                  <tr>
                    <th className="py-2.5 px-4">Size</th>
                    {!isBottom && <th className="py-2.5 px-3">Shoulder</th>}
                    {!isBottom && <th className="py-2.5 px-3">Chest</th>}
                    <th className="py-2.5 px-3">Waist</th>
                    {!isBottom && <th className="py-2.5 px-3">Sleeve</th>}
                    <th className="py-2.5 px-3">Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE6]">
                  {product.sizes.map((s) => (
                    <tr
                      key={s.size}
                      className={selectedSize === s.size ? "bg-amber-50/70 font-semibold" : ""}
                    >
                      <td className="py-2.5 px-4 font-bold">{s.size}</td>
                      {!isBottom && <td className="py-2.5 px-3">{s.shoulderCm} cm</td>}
                      {!isBottom && <td className="py-2.5 px-3">{s.chestCm} cm</td>}
                      <td className="py-2.5 px-3">{s.waistCm} cm</td>
                      {!isBottom && <td className="py-2.5 px-3">{s.sleeveCm} cm</td>}
                      <td className="py-2.5 px-3">{s.lengthCm} cm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Merchandising Complete-the-Look Outfit Builder */}
      {outfitPairings.length > 0 && (
        <section className="rounded-3xl bg-white border border-[#E7E4DC] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C85A32]">
                <Layers className="w-3.5 h-3.5" /> Merchandiser&apos;s Complete-the-Look Pairing
              </span>
              <h2 className="font-editorial text-2xl font-bold text-[#141413] mt-0.5">
                Style This With Your Exact Fitted Match
              </h2>
            </div>
            {outfitAdded && (
              <span className="px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                Full Outfit Added to Bag!
              </span>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {outfitPairings.map((pair) => {
              const pairRec = user?.measurements
                ? recommendProductFit(user.measurements, pair.sizes, pair.category)
                : null;
              return (
                <div
                  key={pair.id}
                  className="rounded-2xl border border-[#E7E4DC] bg-[#FAF9F6] p-4 flex items-center gap-4"
                >
                  <Link
                    href={`/products/${pair.id}`}
                    className="w-24 h-28 rounded-xl bg-white overflow-hidden shrink-0 border border-[#E7E4DC]"
                  >
                    <img
                      src={pair.imageUrl}
                      alt={pair.title}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#C85A32]">{pair.brandName}</span>
                      {pairRec && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold">
                          {pairRec.bestScore}% Fit · {pairRec.recommendedSize}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/products/${pair.id}`}
                      className="block text-sm font-bold text-[#141413] truncate hover:text-[#C85A32]"
                    >
                      {pair.title}
                    </Link>
                    <div className="text-xs text-[#66635E]">
                      Outfit Total:{" "}
                      <strong className="text-[#141413]">
                        {formatLkr(product.priceLkr + pair.priceLkr)}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddCompleteOutfit(pair)}
                      className="mt-1 px-4 py-2 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#C85A32] transition-colors"
                    >
                      + Add Both Pieces ({selectedSize} + {pairRec?.recommendedSize || selectedSize})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
