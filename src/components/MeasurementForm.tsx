"use client";

import { useState } from "react";
import type { BodyMeasurements, FitPreference, SizeLabel } from "@/types";
import { Ruler, Sparkles, Wand2, UserCheck } from "lucide-react";
import {
  analyzeBodySilhouette,
  cmToFtIn,
  estimateMeasurementsFromBasics,
} from "@/lib/fit-engine";

interface MeasurementFormProps {
  value: BodyMeasurements;
  onChange: (next: BodyMeasurements) => void;
  compact?: boolean;
}

const FIELDS: Array<{
  key: keyof Omit<BodyMeasurements, "fitPreference">;
  label: string;
  sinhala: string;
  isWeight?: boolean;
  min: number;
  max: number;
  tip: string;
}> = [
  {
    key: "heightCm",
    label: "Height",
    sinhala: "උස",
    min: 130,
    max: 215,
    tip: "Stand straight against a wall without shoes.",
  },
  {
    key: "weightKg",
    label: "Weight",
    sinhala: "බර",
    isWeight: true,
    min: 35,
    max: 160,
    tip: "Used to calibrate fabric drape & comfort.",
  },
  {
    key: "shoulderCm",
    label: "Shoulder Width",
    sinhala: "උරහිස",
    min: 34,
    max: 60,
    tip: "Straight across the back from shoulder bone to shoulder bone.",
  },
  {
    key: "chestCm",
    label: "Chest",
    sinhala: "පපුව",
    min: 72,
    max: 140,
    tip: "Around the fullest part of your chest, keeping tape level.",
  },
  {
    key: "waistCm",
    label: "Waist",
    sinhala: "ඉණ",
    min: 58,
    max: 135,
    tip: "Around your natural waistline, just above the belly button.",
  },
  {
    key: "hipCm",
    label: "Hip",
    sinhala: "උකුල",
    min: 75,
    max: 145,
    tip: "Around the widest part of your hips.",
  },
  {
    key: "sleeveCm",
    label: "Arm / Sleeve",
    sinhala: "අතේ දිග",
    min: 48,
    max: 78,
    tip: "From the outer edge of your shoulder down to your wrist bone.",
  },
];

export function MeasurementForm({ value, onChange, compact }: MeasurementFormProps) {
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [showEstimator, setShowEstimator] = useState(false);
  const [estBuild, setEstBuild] = useState<"slim" | "average" | "athletic" | "broad">("average");
  const [estUsualSize, setEstUsualSize] = useState<SizeLabel>("M");

  const silhouette = analyzeBodySilhouette(value);

  const displayVal = (field: (typeof FIELDS)[number], rawCm: number): string => {
    if (!rawCm) return "";
    if (field.isWeight || unit === "cm") return String(rawCm);
    return (rawCm / 2.54).toFixed(1);
  };

  const handleFieldChange = (field: (typeof FIELDS)[number], raw: string) => {
    const num = Number(raw) || 0;
    const cmVal = field.isWeight || unit === "cm" ? num : Number((num * 2.54).toFixed(1));
    onChange({
      ...value,
      [field.key]: cmVal,
    });
  };

  const applyNoTapeEstimate = () => {
    const estimated = estimateMeasurementsFromBasics({
      heightCm: value.heightCm || 172,
      weightKg: value.weightKg || 68,
      build: estBuild,
      usualSize: estUsualSize,
      fitPreference: value.fitPreference,
    });
    onChange(estimated);
    setShowEstimator(false);
  };

  const setPref = (fitPreference: FitPreference) => {
    onChange({ ...value, fitPreference });
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Unit Switch + No-Tape Estimator Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowEstimator((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors"
        >
          <Wand2 className="w-3.5 h-3.5 text-[#C85A32]" />
          {showEstimator
            ? "Hide Quick Estimator"
            : "ටේප් එකක් නැද්ද? No-Tape Auto-Estimator (5s)"}
        </button>

        <div className="inline-flex items-center rounded-full border border-[#D8D4C9] bg-white p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setUnit("cm")}
            className={`px-3 py-1 rounded-full transition-colors ${
              unit === "cm" ? "bg-[#141413] text-white" : "text-[#66635E]"
            }`}
          >
            cm
          </button>
          <button
            type="button"
            onClick={() => setUnit("in")}
            className={`px-3 py-1 rounded-full transition-colors ${
              unit === "in" ? "bg-[#141413] text-white" : "text-[#66635E]"
            }`}
          >
            inches
          </button>
        </div>
      </div>

      {/* No-Tape Anthropometric Estimator Drawer */}
      {showEstimator && (
        <div className="rounded-2xl bg-[#FAF9F6] border border-[#D8D4C9] p-4 space-y-3">
          <div className="text-xs font-bold text-[#141413] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />
            Smart Body Estimator — Enter Height, Weight, Build &amp; Usual Size
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <span className="text-[11px] font-semibold text-[#66635E] block mb-1">
                Body Build (ඇඟේ හැඩය)
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(["slim", "average", "athletic", "broad"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setEstBuild(b)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize border ${
                      estBuild === b
                        ? "bg-[#141413] text-white border-[#141413]"
                        : "bg-white text-[#4A4742] border-[#D8D4C9]"
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-[#66635E] block mb-1">
                Usual T-Shirt Size
              </span>
              <div className="grid grid-cols-6 gap-1">
                {(["XS", "S", "M", "L", "XL", "XXL"] as SizeLabel[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setEstUsualSize(s)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                      estUsualSize === s
                        ? "bg-[#C85A32] text-white border-[#C85A32]"
                        : "bg-white text-[#4A4742] border-[#D8D4C9]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={applyNoTapeEstimate}
            className="w-full py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#C85A32] transition-colors"
          >
            Auto-Calculate Shoulder, Chest, Waist, Hip &amp; Sleeve
          </button>
        </div>
      )}

      {/* Exact Measurement Inputs */}
      <div className={`grid gap-3 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-[#141413] mb-1">
              <span>
                {f.label} <span className="text-[#66635E] font-normal">({f.sinhala})</span>
              </span>
              <span className="text-[11px] text-[#66635E]">
                {f.isWeight ? "kg" : unit}
                {f.key === "heightCm" && value.heightCm > 0 ? ` (${cmToFtIn(value.heightCm)})` : ""}
              </span>
            </span>
            <input
              type="number"
              step="0.5"
              required
              value={displayVal(f, value[f.key])}
              onChange={(e) => handleFieldChange(f, e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] bg-white text-sm font-medium focus:outline-none focus:border-[#C85A32]"
            />
            {!compact && <span className="block text-[11px] text-[#7A766F] mt-0.5">{f.tip}</span>}
          </label>
        ))}
      </div>

      {/* Fit Preference */}
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#141413] mb-2">
          <Ruler className="w-3.5 h-3.5 text-[#C85A32]" />
          Preferred Fit Style (කැමති Fit එක)
        </span>
        <div className="grid grid-cols-3 gap-2">
          {(["slim", "regular", "oversized"] as FitPreference[]).map((pref) => (
            <button
              key={pref}
              type="button"
              onClick={() => setPref(pref)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold capitalize border transition-all ${
                value.fitPreference === pref
                  ? "bg-[#141413] text-white border-[#141413]"
                  : "bg-white text-[#4A4742] border-[#D8D4C9] hover:border-[#141413]"
              }`}
            >
              {pref}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Detected Body Silhouette & Merchandising Advice */}
      <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-emerald-950">
        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold">
            Detected Silhouette: {silhouette.type} (BMI {silhouette.bmi})
          </div>
          <p className="text-emerald-900/85 mt-0.5">{silhouette.advice}</p>
        </div>
      </div>
    </div>
  );
}
