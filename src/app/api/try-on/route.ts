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

    const fitReport = evaluateSizeFit(measurements, sizeSpec, product.category);

    // Dual-image Photorealistic Virtual Try-On via Google Gemini API when GEMINI_API_KEY is set
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey && body.userImageDataUrl?.startsWith("data:image/")) {
      const base64Match = body.userImageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (base64Match) {
        const userMime = base64Match[1];
        const userData = base64Match[2];
        const garmentInline = loadLocalGarmentBase64(product.imageUrl);

        const fitNotes = fitReport.parts
          .map((p) => `${p.part}: ${p.verdict} (garment ${p.garmentCm}cm vs body ${p.userCm}cm)`)
          .join("; ");

        const prompt = `Photorealistic Virtual Try-On Task:
Image 1 is the customer. ${
          garmentInline
            ? "Image 2 is the exact garment to dress them in."
            : `The garment is "${product.title}" (${product.colorName}, ${product.fabric}).`
        }
Dress the person in Image 1 wearing this exact ${product.brandName} ${product.category} in Size ${
          sizeSpec.size
        }.
Preserve the customer's exact face, hair, skin tone, body proportions, pose, lighting, and background.
Preserve the garment's exact color, logo/markings, neckline, fabric texture, and silhouette.
Tailoring Fit Calibration: ${fitNotes}. Render realistic fabric folds, natural shadows, and accurate sleeve/hem length matching these measurements.`;

        const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
          { text: prompt },
          { inlineData: { mimeType: userMime, data: userData } },
        ];
        if (garmentInline) {
          parts.push({ inlineData: garmentInline });
        }

        const models = ["gemini-2.5-flash-image", "gemini-2.0-flash-exp-image-generation"];
        for (const model of models) {
          try {
            const geminiRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
                geminiKey
              )}`,
              {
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
                });
              }
            }
          } catch (aiErr) {
            console.warn(`Gemini model ${model} failed, trying fallback:`, aiErr);
          }
        }
      }
    }

    // Pose-Anchored Smart Cutout Composite Mode (runs locally at zero API cost)
    return NextResponse.json({
      mode: "pose-locked-composite",
      generatedImageDataUrl: null,
      fitReport,
      productTitle: product.title,
      size: sizeSpec.size,
      note: "Pose-Locked Cutout Fit-On active (33-point AI body tracking + automatic garment background removal). Add GEMINI_API_KEY in .env.local for full photorealistic fabric & wrinkle generation.",
    });
  } catch (err) {
    console.error("Try-on API error:", err);
    return NextResponse.json({ error: "Virtual try-on processing failed." }, { status: 500 });
  }
}
