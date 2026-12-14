"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, ShoppingBag, Truck, CreditCard, Banknote, Building2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { formatLkr } from "@/lib/fit-engine";
import type { PaymentMethod } from "@/types";

const DISTRICTS = [
  "Colombo",
  "Gampaha",
  "Kalutara",
  "Kandy",
  "Galle",
  "Matara",
  "Kurunegala",
  "Negombo",
  "Jaffna",
  "Anuradhapura",
  "Ratnapura",
  "Badulla",
  "Nuwara Eliya",
  "Batticaloa",
  "Trincomalee",
];

const DELIVERY_FEE = 350;

export default function CartPage() {
  const router = useRouter();
  const { user, cart, cartSubtotal, updateQty, removeFromCart, clearCart } = useApp();

  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone || "");
  const [shippingAddress, setShippingAddress] = useState("");
  const [district, setDistrict] = useState("Colombo");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/auth");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName || user.name,
          customerPhone: customerPhone || user.phone,
          shippingAddress,
          district,
          paymentMethod,
          items: cart.map((c) => ({
            productId: c.productId,
            size: c.size,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order placement failed");
        return;
      }
      clearCart();
      router.push(`/orders?new=${data.order.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-[#B0ACA3] mx-auto" />
        <h1 className="font-editorial text-3xl font-bold text-[#141413]">Your Bag is Empty</h1>
        <p className="text-sm text-[#66635E]">
          Explore Sri Lankan unisex brands and try them on with your exact measurements.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-3 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#C85A32] transition-colors"
        >
          Browse Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-editorial text-3xl font-bold text-[#141413] mb-8">
        Shopping Bag &amp; Islandwide Checkout
      </h1>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Cart items */}
        <div className="lg:col-span-7 space-y-4">
          {cart.map((item) => (
            <div
              key={`${item.productId}-${item.size}`}
              className="rounded-2xl bg-white border border-[#E7E4DC] p-4 flex items-center gap-4"
            >
              <div className="w-20 h-24 rounded-xl bg-[#F5F2EB] flex items-center justify-center p-2 shrink-0">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-semibold text-[#C85A32]">{item.brandName}</span>
                <Link
                  href={`/products/${item.productId}`}
                  className="block font-semibold text-sm text-[#141413] truncate hover:underline"
                >
                  {item.title}
                </Link>
                <div className="text-xs text-[#66635E] mt-0.5">
                  Size: <strong>{item.size}</strong> · {formatLkr(item.priceLkr)} each
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="inline-flex items-center border border-[#D8D4C9] rounded-full">
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, item.size, item.quantity - 1)}
                      className="px-3 py-1 text-sm font-bold hover:bg-[#FAF9F6] rounded-l-full"
                    >
                      −
                    </button>
                    <span className="px-3 text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.productId, item.size, item.quantity + 1)}
                      className="px-3 py-1 text-sm font-bold hover:bg-[#FAF9F6] rounded-r-full"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-bold text-sm">
                      {formatLkr(item.priceLkr * item.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId, item.size)}
                      className="p-1.5 text-[#7A766F] hover:text-rose-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Checkout form */}
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-5 rounded-3xl bg-white border border-[#E7E4DC] p-6 space-y-5"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#141413]">
            <Truck className="w-4 h-4 text-[#C85A32]" />
            Sri Lanka Delivery Details
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {error}
            </div>
          )}

          {!user && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              You need to{" "}
              <Link href="/auth" className="font-bold underline">
                sign in
              </Link>{" "}
              before placing your order.
            </div>
          )}

          <div className="space-y-3">
            <label className="block">
              <span className="text-xs font-semibold block mb-1">Recipient Name</span>
              <input
                type="text"
                required
                value={customerName || user?.name || ""}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4C9] text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold block mb-1">Mobile Number</span>
              <input
                type="tel"
                required
                value={customerPhone || user?.phone || ""}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="077 123 4567"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4C9] text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold block mb-1">District</span>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4C9] text-sm bg-white"
              >
                {DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold block mb-1">Delivery Address</span>
              <textarea
                rows={2}
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="No. 42, Galle Road, Colombo 03"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4C9] text-sm"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold block">Payment Method</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "cod", label: "Cash on Delivery", icon: Banknote },
                { id: "bank_transfer", label: "Bank Transfer", icon: Building2 },
                { id: "payhere", label: "PayHere Card", icon: CreditCard },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as PaymentMethod)}
                    className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 text-[11px] font-semibold transition-colors ${
                      paymentMethod === m.id
                        ? "bg-[#141413] text-white border-[#141413]"
                        : "bg-white text-[#4A4742] border-[#D8D4C9]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E7E4DC] space-y-2 text-sm">
            <div className="flex justify-between text-[#66635E]">
              <span>Subtotal</span>
              <span>{formatLkr(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#66635E]">
              <span>Islandwide Delivery</span>
              <span>{formatLkr(DELIVERY_FEE)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#141413] pt-2 border-t border-[#F0EDE6]">
              <span>Total</span>
              <span>{formatLkr(cartSubtotal + DELIVERY_FEE)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-[#C85A32] text-white text-sm font-semibold hover:bg-[#A64623] transition-colors disabled:opacity-50"
          >
            {submitting ? "Placing Order..." : `Place Order — ${formatLkr(cartSubtotal + DELIVERY_FEE)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
