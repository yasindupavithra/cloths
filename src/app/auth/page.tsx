"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { User, Store, ShieldCheck, ArrowRight, Sparkles } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MeasurementForm } from "@/components/MeasurementForm";
import type { BodyMeasurements } from "@/types";

const DEFAULT_MEASUREMENTS: BodyMeasurements = {
  heightCm: 172,
  weightKg: 68,
  shoulderCm: 44,
  chestCm: 96,
  waistCm: 82,
  hipCm: 96,
  sleeveCm: 61,
  fitPreference: "regular",
};

function AuthPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshAuth } = useApp();

  const initialTab = params.get("tab") === "seller" ? "seller" : "login";
  const [tab, setTab] = useState<"login" | "customer" | "seller">(initialTab);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Shared registration state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Customer measurements
  const [measurements, setMeasurements] = useState<BodyMeasurements>(DEFAULT_MEASUREMENTS);

  // Seller shop state
  const [brandName, setBrandName] = useState("");
  const [city, setCity] = useState("Colombo");
  const [description, setDescription] = useState("");
  const [bankName, setBankName] = useState("Commercial Bank");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");

  const quickDemoLogin = async (demoEmail: string, demoPass: string, redirect: string) => {
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: demoEmail, password: demoPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Demo login failed");
        return;
      }
      await refreshAuth();
      router.push(redirect);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }
      await refreshAuth();
      if (data.user.role === "admin") router.push("/admin");
      else if (data.user.role === "seller") router.push("/seller");
      else router.push("/");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload =
        tab === "seller"
          ? {
              role: "seller",
              name,
              email,
              phone,
              password,
              brandName,
              city,
              description,
              bankName,
              bankAccountNumber,
              bankAccountName,
            }
          : {
              role: "customer",
              name,
              email,
              phone,
              password,
              measurements,
            };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      await refreshAuth();
      router.push(tab === "seller" ? "/seller" : "/");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Quick 1-click Demo Access */}
      <div className="rounded-2xl bg-white border border-[#E7E4DC] p-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C85A32] mb-3">
          <Sparkles className="w-4 h-4" />
          1-Click Demo Accounts (Test All 3 Marketplace Roles)
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => quickDemoLogin("kasun@fiton.lk", "customer123", "/")}
            className="flex items-center justify-between p-3 rounded-xl border border-[#E7E4DC] bg-[#FAF9F6] hover:border-[#141413] text-left transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-[#141413] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-emerald-700" /> Customer Demo
              </div>
              <div className="text-[11px] text-[#66635E]">Kasun · Saved Measurements</div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#66635E]" />
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => quickDemoLogin("seller@colomboloom.lk", "seller123", "/seller")}
            className="flex items-center justify-between p-3 rounded-xl border border-[#E7E4DC] bg-[#FAF9F6] hover:border-[#141413] text-left transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-[#141413] flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-[#C85A32]" /> Seller Brand Demo
              </div>
              <div className="text-[11px] text-[#66635E]">Colombo Loom · Seller Portal</div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#66635E]" />
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => quickDemoLogin("admin@fiton.lk", "admin123", "/admin")}
            className="flex items-center justify-between p-3 rounded-xl border border-[#E7E4DC] bg-[#FAF9F6] hover:border-[#141413] text-left transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-[#141413] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-700" /> Super Admin (Owner)
              </div>
              <div className="text-[11px] text-[#66635E]">Commissions &amp; Approvals</div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#66635E]" />
          </button>
        </div>
      </div>

      {/* Main Auth Card */}
      <div className="rounded-3xl bg-white border border-[#E7E4DC] overflow-hidden shadow-sm">
        <div className="grid grid-cols-3 border-b border-[#E7E4DC] bg-[#FAF9F6]">
          {[
            { id: "login", label: "Sign In" },
            { id: "customer", label: "Customer + Measurements" },
            { id: "seller", label: "Register Your Brand" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id as "login" | "customer" | "seller");
                setError("");
              }}
              className={`py-4 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? "border-[#C85A32] text-[#141413] bg-white"
                  : "border-transparent text-[#66635E] hover:text-[#141413]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8">
          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {error}
            </div>
          )}

          {tab === "login" ? (
            <form onSubmit={handleLogin} className="max-w-md mx-auto space-y-4">
              <div className="text-center mb-6">
                <h1 className="font-editorial text-2xl font-bold text-[#141413]">
                  Welcome Back to FitOn.lk
                </h1>
                <p className="text-sm text-[#66635E] mt-1">
                  Sign in to access your saved body profile, orders, or brand dashboard.
                </p>
              </div>
              <label className="block">
                <span className="text-xs font-semibold text-[#141413] block mb-1">Email</span>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#141413] block mb-1">Password</span>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                />
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#C85A32] transition-colors disabled:opacity-50"
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-6">
              <div>
                <h1 className="font-editorial text-2xl font-bold text-[#141413]">
                  {tab === "customer"
                    ? "Create Your Customer Fit Profile"
                    : "Open Your Clothing Brand on FitOn.lk"}
                </h1>
                <p className="text-sm text-[#66635E] mt-1">
                  {tab === "customer"
                    ? "Include your body measurements once — every garment will automatically show your exact size match and camera fit."
                    : "List your Sri Lankan unisex clothing collection. Platform commission applies only when you make a sale."}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold block mb-1">Full Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sanduni Silva"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold block mb-1">Mobile Number (Sri Lanka)</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="077 123 4567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold block mb-1">Email Address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold block mb-1">Password (min 6 chars)</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                  />
                </label>
              </div>

              {tab === "customer" ? (
                <div className="pt-4 border-t border-[#E7E4DC]">
                  <h2 className="text-sm font-bold text-[#141413] mb-3">
                    Your Body Measurements (Required for AI Try-On &amp; Smart Fit)
                  </h2>
                  <MeasurementForm value={measurements} onChange={setMeasurements} />
                </div>
              ) : (
                <div className="pt-4 border-t border-[#E7E4DC] space-y-4">
                  <h2 className="text-sm font-bold text-[#141413]">Brand &amp; Payout Details</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-semibold block mb-1">Brand / Shop Name</span>
                      <input
                        type="text"
                        required
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="e.g. Ceylon Minimal Co."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold block mb-1">City</span>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Colombo / Kandy / Galle"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-xs font-semibold block mb-1">Brand Description</span>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Tell customers about your fabrics, style, and sizing..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D4C9] text-sm focus:outline-none focus:border-[#C85A32]"
                    />
                  </label>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <label className="block">
                      <span className="text-xs font-semibold block mb-1">Bank Name</span>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#D8D4C9] text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold block mb-1">Account Number</span>
                      <input
                        type="text"
                        value={bankAccountNumber}
                        onChange={(e) => setBankAccountNumber(e.target.value)}
                        placeholder="For payouts"
                        className="w-full px-3 py-2 rounded-xl border border-[#D8D4C9] text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold block mb-1">Account Holder</span>
                      <input
                        type="text"
                        value={bankAccountName}
                        onChange={(e) => setBankAccountName(e.target.value)}
                        placeholder="Business or owner name"
                        className="w-full px-3 py-2 rounded-xl border border-[#D8D4C9] text-sm"
                      />
                    </label>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#C85A32] transition-colors disabled:opacity-50"
              >
                {submitting
                  ? "Creating Account..."
                  : tab === "customer"
                    ? "Save Measurements & Create Account"
                    : "Submit Brand for Approval"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto p-10 text-center text-sm">Loading...</div>}>
      <AuthPageContent />
    </Suspense>
  );
}
