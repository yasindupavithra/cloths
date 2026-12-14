"use client";

export interface GarmentCutoutResult {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  aspectRatio: number;
}

const cutoutCache = new Map<string, GarmentCutoutResult>();

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Loads a garment image, removes uniform studio backgrounds via edge-seeded
 * BFS flood-fill (preserving light garments like bone/sand tees), applies soft
 * anti-aliased alpha feathering, and trims tightly to the garment bounding box.
 */
export async function getGarmentCutout(imageUrl: string): Promise<GarmentCutoutResult> {
  const cached = cutoutCache.get(imageUrl);
  if (cached) return cached;

  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to load garment image"));
    img.src = imageUrl;
  });

  // Work at a crisp, fast resolution for real-time 30fps canvas rendering
  const maxDim = 640;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 500, img.naturalHeight || 500));
  const w = Math.max(1, Math.round((img.naturalWidth || 500) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 500) * scale));

  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const ctx = work.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Check if image already has real transparency (e.g. SVG or transparent PNG)
  let alreadyTransparent = false;
  for (let i = 0; i < 16; i++) {
    const px = i % 4 === 0 ? 2 : i % 4 === 1 ? w - 3 : Math.floor(w / 2);
    const py = i < 8 ? 2 : h - 3;
    const idx = (py * w + px) * 4;
    if (data[idx + 3] < 200) {
      alreadyTransparent = true;
      break;
    }
  }

  if (!alreadyTransparent) {
    // Sample average background RGB from the 4 corners
    const corners = [
      [2, 2],
      [w - 3, 2],
      [2, h - 3],
      [w - 3, h - 3],
    ];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const [cx, cy] of corners) {
      const idx = (cy * w + cx) * 4;
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
    }
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;

    // Verify corners are roughly uniform studio background
    const isUniformStudio = corners.every(([cx, cy]) => {
      const idx = (cy * w + cx) * 4;
      return colorDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB) < 42;
    });

    if (isUniformStudio) {
      // Edge-seeded BFS flood fill to remove outer studio backdrop cleanly
      const visited = new Uint8Array(w * h);
      const isBg = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const hardThreshold = 34;
      const softThreshold = 56;

      const trySeed = (x: number, y: number) => {
        const p = y * w + x;
        if (visited[p]) return;
        const idx = p * 4;
        if (colorDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB) < hardThreshold) {
          visited[p] = 1;
          isBg[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x, 0);
        trySeed(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        trySeed(0, y);
        trySeed(w - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        const x = p % w;
        const y = (p - x) / w;
        const neighbors = [
          x > 0 ? p - 1 : -1,
          x < w - 1 ? p + 1 : -1,
          y > 0 ? p - w : -1,
          y < h - 1 ? p + w : -1,
        ];
        for (const np of neighbors) {
          if (np < 0 || visited[np]) continue;
          visited[np] = 1;
          const idx = np * 4;
          const d = colorDist(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB);
          if (d < hardThreshold) {
            isBg[np] = 1;
            queue[tail++] = np;
          } else if (d < softThreshold) {
            // Soft anti-aliased edge transition
            const alphaRatio = (d - hardThreshold) / (softThreshold - hardThreshold);
            data[idx + 3] = Math.round(255 * alphaRatio);
          }
        }
      }

      for (let p = 0; p < w * h; p++) {
        if (isBg[p]) {
          data[p * 4 + 3] = 0;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }

  // Tightly crop to non-transparent bounding box for exact shoulder/hem math
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 25) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const trimmed = document.createElement("canvas");
  trimmed.width = cropW;
  trimmed.height = cropH;
  trimmed.getContext("2d")!.drawImage(work, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

  const result: GarmentCutoutResult = {
    canvas: trimmed,
    dataUrl: trimmed.toDataURL("image/png"),
    aspectRatio: cropW / cropH,
  };
  cutoutCache.set(imageUrl, result);
  return result;
}
