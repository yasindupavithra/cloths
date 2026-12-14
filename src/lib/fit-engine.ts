import type {
  BodyMeasurements,
  FitPreference,
  FitStatus,
  GarmentCut,
  GarmentSizeMeasurement,
  PartFitEvaluation,
  ProductCategory,
  ProductFitRecommendation,
  SizeFitReport,
  SizeLabel,
  StretchLevel,
} from "@/types";

interface CategoryEaseProfile {
  shoulder: number;
  chest: number;
  waist: number;
  sleeve: number;
  idealLengthRatio: number; // ratio of user heightCm
}

const CATEGORY_EASE: Record<ProductCategory, CategoryEaseProfile> = {
  "t-shirts": { shoulder: 2, chest: 8, waist: 10, sleeve: 0, idealLengthRatio: 0.41 },
  polos: { shoulder: 1.5, chest: 7.5, waist: 9, sleeve: 0, idealLengthRatio: 0.41 },
  "co-ords": { shoulder: 3, chest: 11, waist: 11, sleeve: 1, idealLengthRatio: 0.42 },
  shirts: { shoulder: 1.5, chest: 9, waist: 11, sleeve: 1, idealLengthRatio: 0.43 },
  hoodies: { shoulder: 4, chest: 14, waist: 14, sleeve: 2, idealLengthRatio: 0.42 },
  jackets: { shoulder: 3.5, chest: 13, waist: 13, sleeve: 2, idealLengthRatio: 0.41 },
  "kurta-tunics": { shoulder: 2, chest: 10, waist: 14, sleeve: 1, idealLengthRatio: 0.54 },
  trousers: { shoulder: 0, chest: 0, waist: 3, sleeve: 0, idealLengthRatio: 0.59 },
  denim: { shoulder: 0, chest: 0, waist: 2.5, sleeve: 0, idealLengthRatio: 0.6 },
  shorts: { shoulder: 0, chest: 0, waist: 3, sleeve: 0, idealLengthRatio: 0.27 },
  "gym-wear": { shoulder: 1, chest: 5, waist: 6, sleeve: 0, idealLengthRatio: 0.4 },
};

export interface GarmentPhysicsOptions {
  stretchLevel?: StretchLevel;
  garmentCut?: GarmentCut;
  shrinkagePct?: number;
}

export interface BodySilhouetteProfile {
  type: "Athletic / V-Frame" | "Balanced / Classic" | "Comfort Midsection" | "Lower-Balanced Frame";
  bmi: number;
  advice: string;
}

/**
 * Classifies the customer's body silhouette using real apparel merchandising ratios
 * (chest-to-waist drop, shoulder proportion, hip ratio) to give practical styling guidance.
 */
export function analyzeBodySilhouette(m: BodyMeasurements): BodySilhouetteProfile {
  const heightM = Math.max(1.3, m.heightCm / 100);
  const bmi = Number((m.weightKg / (heightM * heightM)).toFixed(1));
  const chestWaistDrop = m.chestCm - m.waistCm;
  const hipWaistDiff = m.hipCm - m.waistCm;

  if (chestWaistDrop >= 14 && m.shoulderCm >= 44) {
    return {
      type: "Athletic / V-Frame",
      bmi,
      advice:
        "Broad shoulders & tapered waist — drop-shoulder tees, knit polos, and structured jackets flatter your frame best.",
    };
  }
  if (chestWaistDrop <= 7) {
    return {
      type: "Comfort Midsection",
      bmi,
      advice:
        "Prioritize straight/boxy cuts and breathable fabrics with +8cm waist ease. Avoid overly tapered slim shirts.",
    };
  }
  if (hipWaistDiff >= 18) {
    return {
      type: "Lower-Balanced Frame",
      bmi,
      advice:
        "Wide-leg cargos, relaxed pleated trousers, and boxy/cropped tops create an effortless balanced silhouette.",
    };
  }
  return {
    type: "Balanced / Classic",
    bmi,
    advice:
      "Versatile proportions — both tailored regular cuts and modern oversized streetwear silhouettes work cleanly.",
  };
}

/**
 * Practical No-Tape Anthropometric Estimator for shoppers who don't have a tape measure handy.
 */
export function estimateMeasurementsFromBasics(input: {
  heightCm: number;
  weightKg: number;
  build: "slim" | "average" | "athletic" | "broad";
  usualSize: SizeLabel;
  fitPreference: FitPreference;
}): BodyMeasurements {
  const { heightCm, weightKg, build, usualSize, fitPreference } = input;
  const sizeIndex: Record<SizeLabel, number> = { XS: -2, S: -1, M: 0, L: 1, XL: 2, XXL: 3 };
  const sIdx = sizeIndex[usualSize] ?? 0;

  const buildChestMod =
    build === "slim" ? -4 : build === "athletic" ? 3 : build === "broad" ? 6 : 0;
  const buildWaistMod =
    build === "slim" ? -5 : build === "athletic" ? -2 : build === "broad" ? 7 : 0;
  const buildShoulderMod =
    build === "slim" ? -1.5 : build === "athletic" ? 2 : build === "broad" ? 2.5 : 0;

  const weightDelta = (weightKg - 68) * 0.42;
  const heightDelta = (heightCm - 172) * 0.18;

  const shoulderCm = Math.round(
    Math.min(58, Math.max(36, 44 + sIdx * 1.6 + heightDelta * 0.4 + buildShoulderMod))
  );
  const chestCm = Math.round(
    Math.min(136, Math.max(78, 96 + sIdx * 4.5 + weightDelta + buildChestMod))
  );
  const waistCm = Math.round(
    Math.min(130, Math.max(62, 82 + sIdx * 4.5 + weightDelta * 1.05 + buildWaistMod))
  );
  const hipCm = Math.round(Math.min(140, Math.max(80, waistCm + (build === "athletic" ? 13 : 14))));
  const sleeveCm = Math.round(Math.min(74, Math.max(50, heightCm * 0.352)));

  return {
    heightCm,
    weightKg,
    shoulderCm,
    chestCm,
    waistCm,
    hipCm,
    sleeveCm,
    fitPreference,
  };
}

function getPreferenceOffset(pref: BodyMeasurements["fitPreference"]): number {
  if (pref === "slim") return -2.5;
  if (pref === "oversized") return 4.5;
  return 0;
}

function getCutOffset(cut?: GarmentCut): number {
  if (cut === "slim") return -2;
  if (cut === "boxy" || cut === "relaxed") return 2.5;
  if (cut === "oversized") return 4;
  return 0;
}

function classifyDelta(
  deltaFromIdeal: number,
  toleranceTight: number,
  toleranceLoose: number
): { status: FitStatus; verdict: string; score: number } {
  if (deltaFromIdeal < -toleranceTight * 1.8) {
    const score = Math.max(25, Math.round(60 + deltaFromIdeal * 4));
    return { status: "too_tight", verdict: "Too Tight", score };
  }
  if (deltaFromIdeal < -toleranceTight) {
    const score = Math.max(64, Math.round(88 + deltaFromIdeal * 3));
    return { status: "snug", verdict: "Snug / Fitted", score };
  }
  if (deltaFromIdeal <= toleranceLoose) {
    const closeness =
      1 - Math.abs(deltaFromIdeal) / (Math.max(toleranceTight, toleranceLoose) + 1);
    return {
      status: "perfect",
      verdict: "Perfect Fit",
      score: Math.min(100, Math.round(92 + closeness * 8)),
    };
  }
  if (deltaFromIdeal <= toleranceLoose * 2.1) {
    const score = Math.max(68, Math.round(90 - (deltaFromIdeal - toleranceLoose) * 3));
    return { status: "relaxed", verdict: "Relaxed / Loose", score };
  }
  const score = Math.max(35, Math.round(68 - (deltaFromIdeal - toleranceLoose * 2) * 3));
  return { status: "too_loose", verdict: "Too Loose", score };
}

export function evaluateSizeFit(
  user: BodyMeasurements,
  garment: GarmentSizeMeasurement,
  category: ProductCategory,
  physics?: GarmentPhysicsOptions
): SizeFitReport {
  const ease = CATEGORY_EASE[category] || CATEGORY_EASE["t-shirts"];
  const prefOffset = getPreferenceOffset(user.fitPreference);
  const cutOffset = getCutOffset(physics?.garmentCut);
  const stretchBonus =
    physics?.stretchLevel === "high" ? 3.5 : physics?.stretchLevel === "slight" ? 1.5 : 0;
  const shrinkFactor = 1 - (physics?.shrinkagePct || 0) / 100;

  // Apply realistic post-wash shrinkage so customers don't get surprised after wash #2
  const effShoulder = Number((garment.shoulderCm * shrinkFactor).toFixed(1));
  const effChest = Number((garment.chestCm * shrinkFactor).toFixed(1));
  const effWaist = Number((garment.waistCm * shrinkFactor).toFixed(1));
  const effSleeve = Number((garment.sleeveCm * shrinkFactor).toFixed(1));
  const effLength = Number((garment.lengthCm * shrinkFactor).toFixed(1));

  const parts: PartFitEvaluation[] = [];
  const isBottom = category === "trousers" || category === "shorts" || category === "denim";

  if (!isBottom) {
    const idealShoulderEase = ease.shoulder + (prefOffset + cutOffset * 0.5) * 0.4;
    const shoulderEase = Number((effShoulder - user.shoulderCm).toFixed(1));
    const shoulderEval = classifyDelta(
      shoulderEase - idealShoulderEase,
      2 + stretchBonus * 0.4,
      3.5
    );
    parts.push({
      part: "shoulder",
      label: "Shoulder (උරහිස)",
      userCm: user.shoulderCm,
      garmentCm: garment.shoulderCm,
      easeCm: shoulderEase,
      idealEaseCm: Number(idealShoulderEase.toFixed(1)),
      ...shoulderEval,
    });

    const idealChestEase = ease.chest + prefOffset + cutOffset * 0.6;
    const chestEase = Number((effChest - user.chestCm).toFixed(1));
    const chestEval = classifyDelta(chestEase - idealChestEase, 3.5 + stretchBonus, 5);
    parts.push({
      part: "chest",
      label: "Chest (පපුව)",
      userCm: user.chestCm,
      garmentCm: garment.chestCm,
      easeCm: chestEase,
      idealEaseCm: Number(idealChestEase.toFixed(1)),
      ...chestEval,
    });

    if (garment.sleeveCm >= 35) {
      const idealSleeveEase = ease.sleeve + prefOffset * 0.3;
      const sleeveEase = Number((effSleeve - user.sleeveCm).toFixed(1));
      const sleeveEval = classifyDelta(sleeveEase - idealSleeveEase, 2.5, 3);
      parts.push({
        part: "sleeve",
        label: "Sleeve (අතේ දිග)",
        userCm: user.sleeveCm,
        garmentCm: garment.sleeveCm,
        easeCm: sleeveEase,
        idealEaseCm: Number(idealSleeveEase.toFixed(1)),
        ...sleeveEval,
      });
    }
  }

  const idealWaistEase = ease.waist + (isBottom ? prefOffset * 0.35 : prefOffset + cutOffset * 0.5);
  const waistEase = Number((effWaist - user.waistCm).toFixed(1));
  const waistEval = classifyDelta(
    waistEase - idealWaistEase,
    (isBottom ? 2 : 4) + stretchBonus * 0.7,
    isBottom ? 3.5 : 5.5
  );
  parts.push({
    part: "waist",
    label: "Waist (ඉණ)",
    userCm: user.waistCm,
    garmentCm: garment.waistCm,
    easeCm: waistEase,
    idealEaseCm: Number(idealWaistEase.toFixed(1)),
    ...waistEval,
  });

  const idealLength = Math.round(user.heightCm * ease.idealLengthRatio);
  const lengthDiff = Number((effLength - idealLength).toFixed(1));
  const lengthEval = classifyDelta(lengthDiff, 3.5, 5);
  parts.push({
    part: "length",
    label: isBottom ? "Outseam Length (දිග)" : "Garment Length (උසට දිග)",
    userCm: idealLength,
    garmentCm: garment.lengthCm,
    easeCm: lengthDiff,
    idealEaseCm: 0,
    ...lengthEval,
  });

  const avgScore = Math.round(parts.reduce((acc, p) => acc + p.score, 0) / Math.max(1, parts.length));
  const hasTooTight = parts.some((p) => p.status === "too_tight");
  const finalScore = hasTooTight ? Math.min(avgScore, 64) : avgScore;

  let overallVerdict = "Excellent Match";
  if (finalScore >= 90) overallVerdict = "Ideal Fit for Your Frame & Fabric";
  else if (finalScore >= 80) overallVerdict = "Great Everyday Fit";
  else if (finalScore >= 68) overallVerdict = "Wearable — Minor Fit Trade-off";
  else overallVerdict = "Not Recommended — Try Adjacent Size";

  return {
    size: garment.size,
    matchScore: finalScore,
    overallVerdict,
    parts,
    inStock: garment.stock > 0,
  };
}

export function recommendProductFit(
  user: BodyMeasurements,
  sizes: GarmentSizeMeasurement[],
  category: ProductCategory,
  physics?: GarmentPhysicsOptions
): ProductFitRecommendation {
  const allSizes = sizes.map((s) => evaluateSizeFit(user, s, category, physics));
  const sorted = [...allSizes].sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    return b.matchScore - a.matchScore;
  });

  const best = sorted[0];
  const notes = best.parts
    .filter((p) => p.status !== "perfect")
    .slice(0, 2)
    .map((p) => `${p.label.split(" ")[0]}: ${p.verdict}`)
    .join(" · ");

  const shrinkNote =
    physics?.shrinkagePct && physics.shrinkagePct > 0
      ? ` Accounts for ~${physics.shrinkagePct}% natural cotton wash shrinkage.`
      : "";

  const summary =
    notes.length > 0
      ? `Size ${best.size} is your best match (${best.matchScore}%). ${notes}.${shrinkNote}`
      : `Size ${best.size} aligns with all your saved measurements (${best.matchScore}% match).${shrinkNote}`;

  return {
    recommendedSize: best.size,
    bestScore: best.matchScore,
    allSizes,
    summary,
  };
}

export function cmToFtIn(cm: number): string {
  const totalIn = Math.round(cm / 2.54);
  const ft = Math.floor(totalIn / 12);
  const inches = totalIn % 12;
  return `${ft}'${inches}"`;
}

export function formatLkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-LK")}`;
}
