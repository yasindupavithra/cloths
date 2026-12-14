"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Ruler, Camera } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MeasurementForm } from "@/components/MeasurementForm";
import type { BodyMeasurements } from "@/types";

const FALLBACK: BodyMeasurements = {
  heightCm: 172,
  weightKg: 68,
  shoulderCm: 44,
  chestCm: 96,
  waistCm: 82,
  hipCm: 96,
  sleeveCm: 61,
  fitPreference: "regular",
};

export default function ProfilePage() {
  const { user, loadingAuth, refreshAuth } = useApp();
  const [measurements, setMeasurements] = useState<BodyMeasurements>(FALLBACK);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.measurements) {
      setMeasurements(user.measurements);
    }
  }, [user]);

  if (loadingAuth) {
    return <div className="max-w-3xl mx-auto p-10 text-center text-sm">Loading profile...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Ruler className="w-10 h-10 text-[#C85A32] mx-auto" />
        <h1 className="font-editorial text-2xl font-bold">Sign in to manage your Body Profile</h1>
        <p className="text-sm text-[#66635E]">
          Save your measurements once to unlock Smart Fit scores and accurate Camera AI Try-On across
          all Sri Lankan brands.
        </p>
        <Link
          href="/auth"
          className="inline-block px-6 py-3 rounded-full bg-[#141413] text-white text-sm font-semibold"
        >
          Sign In / Register
        </Link>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ measurements }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save measurements");
        return;
      }
      await refreshAuth();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold text-[#141413]">My Body Fit Profile</h1>
          <p className="text-sm text-[#66635E] mt-1">
            Signed in as <strong>{user.name}</strong> ({user.email})
          </p>
        </div>
        <Link
          href="/try-on"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#C85A32] transition-colors"
        >
          <Camera className="w-4 h-4" />
          Launch AI Try-On Studio
        </Link>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-white border border-[#E7E4DC] p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
            {error}
          </div>
        )}
        {saved && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4" /> Your body measurements have been updated! All fit scores
            across FitOn.lk are now recalculated.
          </div>
        )}

        <MeasurementForm value={measurements} onChange={setMeasurements} />

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-7 py-3 rounded-full bg-[#C85A32] text-white text-sm font-semibold hover:bg-[#A64623] transition-colors disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Body Measurements"}
          </button>
        </div>
      </form>
    </div>
  );
}
