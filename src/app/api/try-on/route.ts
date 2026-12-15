import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { evaluateSizeFit } from "@/lib/fit-engine";
import type { BodyMeasurements, SizeLabel } from "@/types";

function loadLocalGarmentBase64(imageUrl: string): { mimeType: string; data: string } | null {
  try {
    if (!imageUrl.startsWith("/")) return null;
    const safePath = path.join(process.cwd(), "public", imageUrl.replace(/^\/+/, ""));
    if (!fs.existsSync(safePath)) return null;
    const ext = path.extname(safePath).toLowerCase();
    const mimeType =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    const data = fs.readFileSync(safePath).toString("base64");
    return { mimeType, data };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      productId: string;
      size: SizeLabel;
      userImageDataUrl: string;
      measurements?: BodyMeasurements;
    };

    const db = readDb();
    const product = db.products.find((p) => p.id === body.productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const sizeSpec = product.sizes.find((s) => s.size === body.size) || product.sizes[0];
    const currentUser = await getCurrentUser();
    const measurements: BodyMeasurements = body.measurements ||
      currentUser?.measurements || {
        heightCm: 172,
        weightKg: 68,
        shoulderCm: 44,
        chestCm: 96,
        waistCm: 82,
        hipCm: 96,
        sleeveCm: 61,
        fitPreference: "regular",
      };

    const fitReport = evaluateSizeFit(measurements, sizeSpec, product.category, {
      stretchLevel: product.stretchLevel,
      garmentCut: product.garmentCut,
      shrinkagePct: product.shrinkagePct,
    });

    const isBottom =
      product.category === "trousers" ||
      product.category === "shorts" ||
      product.category === "denim";

    const garmentInline = loadLocalGarmentBase64(product.imageUrl);

    // 1. Optional FASHN AI Dedicated Virtual Try-On API (highest fashion fidelity)
    const fashnKey = process.env.FASHN_API_KEY;
    if (fashnKey && body.userImageDataUrl?.startsWith("data:image/") && garmentInline) {
      try {
        const garmentDataUrl = `data:${garmentInline.mimeType};base64,${garmentInline.data}`;
        const runRes = await fetch("https://api.fashn.ai/v1/run", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${fashnKey}`,
          },
          body: JSON.stringify({
            model_image: body.userImageDataUrl,
            garment_image: garmentDataUrl,
            category: isBottom ? "bottoms" : "tops",
            mode: "balanced",
          }),
        });
        if (runRes.ok) {
          const { id } = (await runRes.json()) as { id?: string };
          if (id) {
            for (let attempt = 0; attempt < 25; attempt++) {
              await new Promise((r) => setTimeout(r, 1500));
              const pollRes = await fetch(`https://api.fashn.ai/v1/status/${id}`, {
                headers: { Authorization: `Bearer ${fashnKey}` },
              });
              if (pollRes.ok) {
                const statusJson = (await pollRes.json()) as {
                  status?: string;
                  output?: string[];
                };
                if (statusJson.status === "completed" && statusJson.output?.[0]) {
                  return NextResponse.json({
                    mode: "fashn-generative",
                    generatedImageDataUrl: statusJson.output[0],
                    fitReport,
                    productTitle: product.title,
                    size: sizeSpec.size,
                    hasRealAiKey: true,
                  });
                }
                if (statusJson.status === "failed") break;
              }
            }
          }
        }
      } catch (fashnErr) {
        console.warn("FASHN AI Try-On fallback triggered:", fashnErr);
      }
    }

    // 2. Google Gemini Dual-Image Photorealistic Virtual Try-On (free tier / low-cost)
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey && body.userImageDataUrl?.startsWith("data:image/")) {
      const base64Match = body.userImageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (base64Match) {
        const userMime = base64Match[1];
        const userData = base64Match[2];

        const fitNotes = fitReport.parts
          .map((p) => `${p.part}: ${p.verdict} (garment ${p.garmentCm}cm vs body ${p.userCm}cm)`)
          .join("; ");

        const replaceTarget = isBottom
          ? "completely replace the lower-body pants/shorts the person is currently wearing"
          : "completely replace the upper-body shirt/top the person is currently wearing (remove old collar, old sleeves, and old fabric completely)";

        const prompt = `Photorealistic E-Commerce Virtual Try-On:
Image 1 is a real customer photographed in front of a camera.
${
  garmentInline
    ? "Image 2 is the exact product garment from our store."
    : `The garment is "${product.title}" (${product.colorName}, ${product.fabric}).`
}
Task: Edit Image 1 so the person is genuinely WEARING this exact ${product.brandName} ${
          product.category
        } in Size ${sizeSpec.size}.
CRITICAL RULES:
- ${replaceTarget} with the garment from Image 2.
- Keep the person's exact face, expression, hair, neck, arms/hands, skin tone, body shape, pose, room lighting, and background 100% identical to Image 1.
- Preserve the garment's exact color, logo/markings, neckline, fabric texture, and silhouette from Image 2.
- Render realistic 3D fabric wrapping around the torso/arms, natural creases/folds, realistic shadows matching Image 1's lighting, and proper occlusion where hair, chin, or arms overlap the garment.
- Tailoring Fit Calibration for Size ${sizeSpec.size}: ${fitNotes}. Make the tightness/looseness, shoulder drop, and hem length accurately reflect these measurements.`;

        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
          { text: prompt },
          { inlineData: { mimeType: userMime, data: userData } },
        ];
        if (garmentInline) {
          parts.push({ inlineData: garmentInline });
        }

        const isVertexExpressKey = geminiKey.startsWith("AQ.");
        const models = ["gemini-2.5-flash-image", "gemini-2.0-flash-exp-image-generation"];
        let lastAiError = "";
        for (const model of models) {
          try {
            const endpoint = isVertexExpressKey
              ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(
                  geminiKey
                )}`
              : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
                  geminiKey
                )}`;
            const geminiRes = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{ parts }],
                  generationConfig: {
                    responseModalities: ["IMAGE", "TEXT"],
                  },
                }),
              }
            );

            if (geminiRes.ok) {
              const geminiJson = (await geminiRes.json()) as {
                candidates?: Array<{
                  content?: {
                    parts?: Array<{
                      inlineData?: { mimeType: string; data: string };
                    }>;
                  };
                }>;
              };
              const imagePart = geminiJson.candidates?.[0]?.content?.parts?.find(
                (p) => p.inlineData
              );
              if (imagePart?.inlineData) {
                return NextResponse.json({
                  mode: "gemini-generative",
                  generatedImageDataUrl: `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`,
                  fitReport,
                  productTitle: product.title,
                  size: sizeSpec.size,
                  hasRealAiKey: true,
                });
              }
              lastAiError = `${model}: no image returned`;
            } else {
              const errTxt = await geminiRes.text();
              lastAiError = `${model} HTTP ${geminiRes.status}: ${errTxt.slice(0, 180)}`;
            }
          } catch (aiErr) {
            lastAiError = `${model}: ${aiErr instanceof Error ? aiErr.message : "network error"}`;
            console.warn(`Gemini model ${model} failed, trying fallback:`, aiErr);
          }
        }
        return NextResponse.json({
          mode: "pose-locked-composite",
          generatedImageDataUrl: null,
          fitReport,
          productTitle: product.title,
          size: sizeSpec.size,
          hasRealAiKey: true,
          aiError: lastAiError,
          note: `AI key detected, but Gemini returned an error (${lastAiError}). Falling back to Pose-Locked Cutout preview.`,
        });
      }
    }

    // 3. Fallback when no GEMINI_API_KEY / FASHN_API_KEY is configured yet
    return NextResponse.json({
      mode: "pose-locked-composite",
      generatedImageDataUrl: null,
      fitReport,
      productTitle: product.title,
      size: sizeSpec.size,
      hasRealAiKey: false,
      note: "To make the AI actually replace your current clothes with photorealistic 3D fabric draping, add GEMINI_API_KEY (free at aistudio.google.com) or FASHN_API_KEY in Vercel → Settings → Environment Variables.",
    });
  } catch (err) {
    console.error("Try-on API error:", err);
    return NextResponse.json({ error: "Virtual try-on processing failed." }, { status: 500 });
  }
}
