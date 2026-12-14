"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  TrendingUp,
  Store,
  CheckCircle2,
  XCircle,
  Percent,
  Wallet,
} from "lucide-react";
import type { Order, PlatformSettings, SellerShop } from "@/types";
import { useApp } from "@/context/AppContext";
import { formatLkr } from "@/lib/fit-engine";

interface SellerWithStats extends SellerShop {
  productCount: number;
  stats: {
    grossLkr: number;
    commissionLkr: number;
    netPayoutLkr: number;
    unpaidLkr: number;
    itemCount: number;
  };
}

interface AdminData {
  settings: PlatformSettings;
  metrics: {
    totalGmvLkr: number;
    totalCommissionLkr: number;
    pendingPayoutsLkr: number;
    paidPayoutsLkr: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    approvedSellers: number;
    pendingSellers: number;
  };
  sellers: SellerWithStats[];
  orders: Order[];
}

export default function SuperAdminPage() {
  const { user, loadingAuth } = useApp();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [commissionInput, setCommissionInput] = useState("10");
  const [deliveryInput, setDeliveryInput] = useState("350");
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState("");

  const loadAdmin = useCallback(async () => {
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AdminData;
        setData(json);
        setCommissionInput(String(json.settings.defaultCommissionRate));
        setDeliveryInput(String(json.settings.deliveryFeeLkr));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      loadAdmin();
    } else {
      setLoading(false);
    }
  }, [user, loadAdmin]);

  if (loadingAuth || loading) {
    return (
      <div className="max-w-7xl mx-auto p-10 text-center text-sm">Loading Super Admin Dashboard...</div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-indigo-700 mx-auto" />
        <h1 className="font-editorial text-2xl font-bold">Super Admin (Platform Owner) Only</h1>
        <p className="text-sm text-[#66635E]">
          Sign in with the Super Admin account to manage marketplace commissions, approve seller
          brands, and track your platform profits.
        </p>
        <Link
          href="/auth"
          className="inline-block px-6 py-3 rounded-full bg-[#141413] text-white text-sm font-semibold"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultCommissionRate: Number(commissionInput),
          deliveryFeeLkr: Number(deliveryInput),
        }),
      });
      await loadAdmin();
      showToast(`Platform commission updated to ${commissionInput}%!`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSellerAction = async (
    sellerId: string,
    sellerStatus: "approved" | "suspended"
  ) => {
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sellerId, sellerStatus }),
    });
    await loadAdmin();
    showToast(`Brand status updated to ${sellerStatus}.`);
  };

  const handleMarkPaid = async (sellerId: string, brandName: string) => {
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markSellerPaid: sellerId }),
    });
    await loadAdmin();
    showToast(`Marked all pending payouts for ${brandName} as Paid.`);
  };

  if (!data) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
            <ShieldCheck className="w-4 h-4" /> Platform Owner Control Center
          </span>
          <h1 className="font-editorial text-3xl font-bold text-[#141413] mt-1">
            FitOn.lk Revenue &amp; Brand Commission Dashboard
          </h1>
        </div>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {toast}
        </div>
      )}

      {/* Owner Profit & Marketplace KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-emerald-900 text-white p-5">
          <div className="text-xs text-emerald-200 flex items-center gap-1.5 font-semibold">
            <TrendingUp className="w-4 h-4" /> Your Commission Profit
          </div>
          <div className="text-3xl font-bold mt-1.5">
            {formatLkr(data.metrics.totalCommissionLkr)}
          </div>
          <div className="text-[11px] text-emerald-200/80 mt-1">
            Earned across {data.metrics.totalOrders} orders
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E4DC] p-5">
          <div className="text-xs text-[#66635E]">Total Marketplace GMV</div>
          <div className="text-2xl font-bold text-[#141413] mt-1.5">
            {formatLkr(data.metrics.totalGmvLkr)}
          </div>
          <div className="text-[11px] text-[#66635E] mt-1">
            {data.metrics.totalProducts} unisex products listed
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E4DC] p-5">
          <div className="text-xs text-[#66635E] flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5 text-[#C85A32]" /> Pending Seller Payouts
          </div>
          <div className="text-2xl font-bold text-[#C85A32] mt-1.5">
            {formatLkr(data.metrics.pendingPayoutsLkr)}
          </div>
          <div className="text-[11px] text-[#66635E] mt-1">
            Paid out: {formatLkr(data.metrics.paidPayoutsLkr)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7E4DC] p-5">
          <div className="text-xs text-[#66635E] flex items-center gap-1">
            <Store className="w-3.5 h-3.5" /> Registered Brands
          </div>
          <div className="text-2xl font-bold text-[#141413] mt-1.5">
            {data.metrics.approvedSellers} Active
          </div>
          <div className="text-[11px] text-amber-700 font-semibold mt-1">
            {data.metrics.pendingSellers} awaiting approval
          </div>
        </div>
      </div>

      {/* Global Commission Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl bg-white border border-[#E7E4DC] p-5 flex flex-wrap items-end gap-4"
      >
        <div>
          <span className="text-xs font-bold text-[#141413] flex items-center gap-1 mb-1">
            <Percent className="w-3.5 h-3.5 text-[#C85A32]" /> Global Platform Commission (%)
          </span>
          <input
            type="number"
            min={0}
            max={50}
            step="0.5"
            value={commissionInput}
            onChange={(e) => setCommissionInput(e.target.value)}
            className="w-40 px-3.5 py-2 rounded-xl border border-[#D8D4C9] text-sm font-bold"
          />
        </div>
        <div>
          <span className="text-xs font-bold text-[#141413] block mb-1">
            Islandwide Delivery Fee (LKR)
          </span>
          <input
            type="number"
            min={0}
            step="50"
            value={deliveryInput}
            onChange={(e) => setDeliveryInput(e.target.value)}
            className="w-40 px-3.5 py-2 rounded-xl border border-[#D8D4C9] text-sm font-bold"
          />
        </div>
        <button
          type="submit"
          disabled={savingSettings}
          className="px-5 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#C85A32] transition-colors"
        >
          {savingSettings ? "Saving..." : "Update Commission Rate"}
        </button>
      </form>

      {/* Sellers / Brands Table */}
      <div className="rounded-2xl bg-white border border-[#E7E4DC] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E4DC] bg-[#FAF9F6] font-bold text-sm text-[#141413]">
          Marketplace Brands, Approvals &amp; Payouts
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF9F6] text-[#66635E] border-b border-[#E7E4DC]">
              <tr>
                <th className="py-3 px-4">Brand</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Products</th>
                <th className="py-3 px-3">Gross Sales</th>
                <th className="py-3 px-3">Your Commission</th>
                <th className="py-3 px-3">Unpaid Payout</th>
                <th className="py-3 px-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {data.sellers.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#141413]">{s.brandName}</div>
                    <div className="text-[#66635E]">
                      {s.city} · {s.bankName} ({s.bankAccountNumber || "N/A"})
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                        s.status === "approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : s.status === "pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-semibold">{s.productCount}</td>
                  <td className="py-3 px-3 font-semibold">{formatLkr(s.stats.grossLkr)}</td>
                  <td className="py-3 px-3 font-bold text-emerald-800">
                    +{formatLkr(s.stats.commissionLkr)}
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#C85A32]">
                    {formatLkr(s.stats.unpaidLkr)}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {s.status !== "approved" && (
                        <button
                          type="button"
                          onClick={() => handleSellerAction(s.id, "approved")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-semibold hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                      )}
                      {s.status === "approved" && (
                        <button
                          type="button"
                          onClick={() => handleSellerAction(s.id, "suspended")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-rose-300 text-rose-700 text-[11px] font-semibold hover:bg-rose-50"
                        >
                          <XCircle className="w-3 h-3" /> Suspend
                        </button>
                      )}
                      {s.stats.unpaidLkr > 0 && (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(s.id, s.brandName)}
                          className="px-2.5 py-1 rounded-full bg-[#141413] text-white text-[11px] font-semibold hover:bg-[#C85A32]"
                        >
                          Mark Paid
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Commission Ledger */}
      <div className="rounded-2xl bg-white border border-[#E7E4DC] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E4DC] bg-[#FAF9F6] font-bold text-sm text-[#141413]">
          Order Commission Ledger
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF9F6] text-[#66635E] border-b border-[#E7E4DC]">
              <tr>
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Items</th>
                <th className="py-3 px-3">Order Total</th>
                <th className="py-3 px-3">Your Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {data.orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 px-4 font-bold">{o.id}</td>
                  <td className="py-3 px-3">
                    {o.customerName} · <span className="text-[#66635E]">{o.district}</span>
                  </td>
                  <td className="py-3 px-3">
                    {o.items.map((i) => `${i.brandName}: ${i.productTitle} (${i.size})`).join(", ")}
                  </td>
                  <td className="py-3 px-3 font-semibold">{formatLkr(o.totalLkr)}</td>
                  <td className="py-3 px-3 font-bold text-emerald-800">
                    +{formatLkr(o.totalCommissionLkr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
