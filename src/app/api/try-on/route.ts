import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { readDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { evaluateSizeFit } from "@/lib/fit-engine";
import type { BodyMeasurements, SizeLabel } from "@/types";

export const maxDuration = 60;

function loadLocalGarmentBuffer(
  imageUrl: string
): { mimeType: string; buffer: Buffer; filename: string } | null {
  try {
    if (!imageUrl.startsWith("/")) return null;
    const safePath = path.join(process.cwd(), "public", imageUrl.replace(/^\/+/, ""));
    if (!fs.existsSync(safePath)) return null;
    const ext = path.extname(safePath).toLowerCase();
    const mimeType =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    const buffer = fs.readFileSync(safePath);
    return { mimeType, buffer, filename: path.basename(safePath) };
  } catch {
    return null;
  }
}

function parseDataUrl(
  dataUrl: string
): { mimeType: string; buffer: Buffer; filename: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1];
  const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  return {
    mimeType,
    buffer: Buffer.from(match[2], "base64"),
    filename: `customer.${ext}`,
  };
}

async function uploadToGradioSpace(
  spaceHost: string,
  file: { mimeType: string; buffer: Buffer; filename: string },
  hfHeaders: Record<string, string>
): Promise<string> {
  const form = new FormData();
  const blob = new Blob([new Uint8Array(file.buffer)], { type: file.mimeType });
  form.append("files", blob, file.filename);
  const res = await fetch(`https://${spaceHost}/gradio_api/upload`, {
    method: "POST",
    headers: hfHeaders,
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Gradio upload failed (${res.status})`);
  }
  const paths = (await res.json()) as string[];
  if (!paths?.[0]) throw new Error("Gradio upload returned empty path");
  return paths[0];
}

async function callGradioSpace(
  spaceHost: string,
  endpoint: string,
  data: unknown[],
  hfHeaders: Record<string, string>,
  timeoutMs = 42000
): Promise<unknown[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const startRes = await fetch(`https://${spaceHost}/gradio_api/call/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...hfHeaders },
      body: JSON.stringify({ data }),
      signal: controller.signal,
    });
    if (!startRes.ok) {
      throw new Error(`Gradio call start failed (${startRes.status})`);
    }
    const { event_id } = (await startRes.json()) as { event_id?: string };
    if (!event_id) throw new Error("No event_id returned from Gradio");

    const streamRes = await fetch(
      `https://${spaceHost}/gradio_api/call/${endpoint}/${event_id}`,
      {
        headers: hfHeaders,
        signal: controller.signal,
      }
    );
    if (!streamRes.ok) {
      throw new Error(`Gradio SSE failed (${streamRes.status})`);
    }

    const text = await streamRes.text();
    const lines = text.split("\n");
    let lastEvent = "";
    for (const line of lines) {
      if (line.startsWith("event:")) {
        lastEvent = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        const raw = line.slice(5).trim();
        if (lastEvent === "complete") {
          return JSON.parse(raw) as unknown[];
        }
        if (lastEvent === "error") {
          throw new Error(`Gradio inference error: ${raw.slice(0, 160)}`);
        }
      }
    }
    throw new Error("Gradio stream ended without complete event");
  } finally {
    clearTimeout(timer);
  }
}

async function fetchImageAsDataUrl(
  url: string,
  hfHeaders: Record<string, string>
): Promise<string> {
  const res = await fetch(url, { headers: hfHeaders });
  if (!res.ok) throw new Error(`Failed to fetch generated image (${res.status})`);
  const mime = res.headers.get("content-type") || "image/png";
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${mime};base64,${buf.toString("base64")}`;
}

async function runHuggingFaceFreeTryOn(
  userImg: { mimeType: string; buffer: Buffer; filename: string },
  garmentImg: { mimeType: string; buffer: Buffer; filename: string },
  isBottom: boolean
): Promise<{ dataUrl: string; engine: string } | { error: string }> {
  const hfToken = process.env.HF_TOKEN;
  const hfHeaders: Record<string, string> = hfToken
    ? { Authorization: `Bearer ${hfToken}` }
    : {};

  const errors: string[] = [];

  // Engine A: Leffa (State-of-the-art Free Hugging Face Virtual Try-On)
  try {
    const host = "franciszzj-leffa.hf.space";
    const [personPath, garmentPath] = await Promise.all([
      uploadToGradioSpace(host, userImg, hfHeaders),
      uploadToGradioSpace(host, garmentImg, hfHeaders),
    ]);
    const payload = [
      { path: personPath, meta: { _type: "gradio.FileData" } },
      { path: garmentPath, meta: { _type: "gradio.FileData" } },
      true, // ref_acceleration for faster response
      20, // step
      2.5, // scale
      42, // seed
      isBottom ? "dress_code" : "viton_hd", // vt_model_type
      isBottom ? "lower_body" : "upper_body", // vt_garment_type
      false, // vt_repaint
    ];
    const result = await callGradioSpace(host, "leffa_predict_vt", payload, hfHeaders, 40000);
    const outObj = result?.[0] as { url?: string; path?: string } | undefined;
    const outUrl =
      outObj?.url ||
      (outObj?.path ? `https://${host}/gradio_api/file=${outObj.path}` : null);
    if (outUrl) {
      const dataUrl = await fetchImageAsDataUrl(outUrl, hfHeaders);
      return { dataUrl, engine: "hf-leffa" };
    }
    errors.push("Leffa returned no output image");
  } catch (e) {
    errors.push(`Leffa: ${e instanceof Error ? e.message : "failed"}`);
  }

  // Engine B: OOTDiffusion (Backup Free Hugging Face Virtual Try-On)
  try {
    const host = "levihsu-ootdiffusion.hf.space";
    const [personPath, garmentPath] = await Promise.all([
      uploadToGradioSpace(host, userImg, hfHeaders),
      uploadToGradioSpace(host, garmentImg, hfHeaders),
    ]);
    const payload = [
      { path: personPath, meta: { _type: "gradio.FileData" } },
      { path: garmentPath, meta: { _type: "gradio.FileData" } },
      isBottom ? "Lower-body" : "Upper-body",
      1, // n_samples
      20, // n_steps
      2.0, // image_scale
      -1, // seed
    ];
    const result = await callGradioSpace(host, "process_dc", payload, hfHeaders, 40000);
    const gallery = result?.[0] as Array<{ image?: { url?: string; path?: string } }> | undefined;
    const first = gallery?.[0]?.image;
    const outUrl =
      first?.url || (first?.path ? `https://${host}/gradio_api/file=${first.path}` : null);
    if (outUrl) {
      const dataUrl = await fetchImageAsDataUrl(outUrl, hfHeaders);
      return { dataUrl, engine: "hf-ootdiffusion" };
    }
    errors.push("OOTDiffusion returned no output image");
  } catch (e) {
    errors.push(`OOTDiffusion: ${e instanceof Error ? e.message : "failed"}`);
  }

  return { error: errors.join(" | ") };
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

    const userImg = body.userImageDataUrl ? parseDataUrl(body.userImageDataUrl) : null;
    const garmentImg = loadLocalGarmentBuffer(product.imageUrl);

    // 1. Optional FASHN AI Dedicated Virtual Try-On API (if configured)
    const fashnKey = process.env.FASHN_API_KEY;
    if (fashnKey && userImg && garmentImg) {
      try {
        const garmentDataUrl = `data:${garmentImg.mimeType};base64,${garmentImg.buffer.toString(
          "base64"
        )}`;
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

    // 2. FREE Hugging Face Virtual Try-On (Leffa + OOTDiffusion — Zero Cost, No Card Needed!)
    let hfError = "";
    if (userImg && garmentImg) {
      const hfResult = await runHuggingFaceFreeTryOn(userImg, garmentImg, isBottom);
      if ("dataUrl" in hfResult) {
        return NextResponse.json({
          mode: hfResult.engine,
          generatedImageDataUrl: hfResult.dataUrl,
          fitReport,
          productTitle: product.title,
          size: sizeSpec.size,
          hasRealAiKey: true,
        });
      }
      hfError = hfResult.error;
    }

    // 3. Optional Google Gemini Paid Image Generation (if GEMINI_API_KEY with billing is set)
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey && userImg) {
      const fitNotes = fitReport.parts
        .map((p) => `${p.part}: ${p.verdict} (garment ${p.garmentCm}cm vs body ${p.userCm}cm)`)
        .join("; ");

      const replaceTarget = isBottom
        ? "completely replace the lower-body pants/shorts the person is currently wearing"
        : "completely replace the upper-body shirt/top the person is currently wearing";

      const prompt = `Photorealistic E-Commerce Virtual Try-On: Image 1 is the customer. ${
        garmentImg ? "Image 2 is the exact garment." : product.title
      } Edit Image 1 so the person is genuinely WEARING this ${product.brandName} ${
        product.category
      } in Size ${sizeSpec.size}. ${replaceTarget}. Keep exact face, pose, lighting, and background. Tailoring calibration: ${fitNotes}.`;

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
        { text: prompt },
        { inlineData: { mimeType: userImg.mimeType, data: userImg.buffer.toString("base64") } },
      ];
      if (garmentImg) {
        parts.push({
          inlineData: {
            mimeType: garmentImg.mimeType,
            data: garmentImg.buffer.toString("base64"),
          },
        });
      }

      for (const model of ["gemini-3.1-flash-image", "gemini-2.5-flash-image"]) {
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
                generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
              }),
            }
          );
          if (geminiRes.ok) {
            const geminiJson = (await geminiRes.json()) as {
              candidates?: Array<{
                content?: {
                  parts?: Array<{ inlineData?: { mimeType: string; data: string } }>;
                };
              }>;
            };
            const imagePart = geminiJson.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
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
          }
        } catch {
          // continue fallback
        }
      }
    }

    // 4. Final graceful fallback to local Pose-Locked Cutout preview
    return NextResponse.json({
      mode: "pose-locked-composite",
      generatedImageDataUrl: null,
      fitReport,
      productTitle: product.title,
      size: sizeSpec.size,
      hasRealAiKey: false,
      aiError: hfError || undefined,
      note: hfError
        ? `Free Hugging Face GPU is momentarily busy (${hfError.slice(0, 140)}). Showing instant Pose-Locked Cutout preview — try again in a few seconds, or add a free HF_TOKEN in Vercel for higher priority.`
        : "Showing Pose-Locked Cutout preview.",
    });
  } catch (err) {
    console.error("Try-on API error:", err);
    return NextResponse.json({ error: "Virtual try-on processing failed." }, { status: 500 });
  }
}
