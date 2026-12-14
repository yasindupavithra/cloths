"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Package, CheckCircle2 } from "lucide-react";
import type { Order } from "@/types";
import { formatLkr } from "@/lib/fit-engine";
import { useApp } from "@/context/AppContext";

function OrdersContent() {
  const { user, loadingAuth } = useApp();
  const params = useSearchParams();
  const newOrderId = params.get("new");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    fetch("/api/orders", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (active && data.orders) setOrders(data.orders);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loadingAuth || loading) {
    return <div className="max-w-4xl mx-auto p-10 text-center text-sm">Loading orders...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Package className="w-10 h-10 text-[#C85A32] mx-auto" />
        <h1 className="font-editorial text-2xl font-bold">Sign in to view your orders</h1>
        <Link
          href="/auth"
          className="inline-block px-6 py-3 rounded-full bg-[#141413] text-white text-sm font-semibold"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="font-editorial text-3xl font-bold text-[#141413]">My Orders</h1>

      {newOrderId && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <div>
            Order <strong>{newOrderId}</strong> confirmed! The seller brand(s) have received your
            order and will dispatch shortly.
          </div>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E7E4DC] p-12 text-center space-y-3">
          <p className="font-semibold">No orders placed yet.</p>
          <Link href="/" className="text-sm text-[#C85A32] font-semibold underline">
            Explore FitOn.lk Marketplace
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl bg-white border border-[#E7E4DC] overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E7E4DC] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-[#141413]">{order.id}</span>
                  <span className="mx-2 text-[#B0ACA3]">·</span>
                  <span className="text-[#66635E]">
                    {new Date(order.createdAt).toLocaleDateString("en-LK", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <div className="font-bold text-[#141413]">
                  Total: {formatLkr(order.totalLkr)} ({order.paymentMethod.replace("_", " ").toUpperCase()})
                </div>
              </div>

              <div className="p-5 divide-y divide-[#F0EDE6]">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-4">
                    <div className="w-14 h-16 rounded-lg bg-[#F5F2EB] p-1.5 shrink-0">
                      <img
                        src={item.productImage}
                        alt={item.productTitle}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold text-[#C85A32]">
                        {item.brandName}
                      </div>
                      <div className="text-sm font-semibold text-[#141413] truncate">
                        {item.productTitle}
                      </div>
                      <div className="text-xs text-[#66635E]">
                        Size {item.size} × {item.quantity} · {formatLkr(item.lineTotalLkr)}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize bg-[#FAF9F6] border border-[#D8D4C9]">
                      {item.fulfillmentStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto p-10 text-center text-sm">Loading...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
