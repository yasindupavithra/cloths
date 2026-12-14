"use client";

import type { FitStatus, SizeFitReport } from "@/types";
import { CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";

function statusStyles(status: FitStatus): { badge: string; bar: string } {
  switch (status) {
    case "perfect":
      return {
        badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
        bar: "bg-emerald-600",
      };
    case "snug":
    case "relaxed":
      return {
        badge: "bg-amber-50 text-amber-800 border-amber-200",
        bar: "bg-amber-500",
      };
    default:
      return {
        badge: "bg-rose-50 text-rose-800 border-rose-200",
        bar: "bg-rose-500",
      };
  }
}

export function FitBreakdownCard({
  report,
  isRecommended,
}: {
  report: SizeFitReport;
  isRecommended?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#141413]">
              Size {report.size} Fit Analysis
            </span>
            {isRecommended && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                <Sparkles className="w-3 h-3" /> Best Match
              </span>
            )}
          </div>
          <p className="text-xs text-[#66635E] mt-0.5">{report.overallVerdict}</p>
        </div>

        <div className="text-right">
          <div className="text-2xl font-bold text-[#141413]">{report.matchScore}%</div>
          <div className="text-[10px] uppercase tracking-wider text-[#66635E]">Fit Score</div>
        </div>
      </div>

      <div className="space-y-3">
        {report.parts.map((part) => {
          const st = statusStyles(part.status);
          return (
            <div key={part.part} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#141413]">{part.label}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#66635E]">
                    You: <strong>{part.userCm}cm</strong> · Garment: <strong>{part.garmentCm}cm</strong>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${st.badge}`}
                  >
                    {part.status === "perfect" ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {part.verdict}
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F0EDE6] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${st.bar}`}
                  style={{ width: `${Math.min(100, Math.max(15, part.score))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
