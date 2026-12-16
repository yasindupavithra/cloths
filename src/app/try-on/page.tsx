"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Camera,
  CameraOff,
  Sparkles,
  Upload,
  ShoppingBag,
  RotateCcw,
  Check,
  Sliders,
  Ruler,
  ScanLine,
  Activity,
  Eye,
} from "lucide-react";
import type { BodyMeasurements, FitStatus, Product, SizeFitReport, SizeLabel } from "@/types";
import { useApp } from "@/context/AppContext";
import { evaluateSizeFit, formatLkr, recommendProductFit } from "@/lib/fit-engine";
import { FitBreakdownCard } from "@/components/FitBreakdownCard";
import { getGarmentCutout, type GarmentCutoutResult } from "@/lib/garment-cutout";

interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

interface SmoothedBodyPose {
  leftShoulder: { x: number; y: number };
  rightShoulder: { x: number; y: number };
  leftHip: { x: number; y: number };
  rightHip: { x: number; y: number };
  leftElbow: { x: number; y: number };
  rightElbow: { x: number; y: number };
  leftWrist: { x: number; y: number };
  rightWrist: { x: number; y: number };
  leftAnkle: { x: number; y: number };
  rightAnkle: { x: number; y: number };
  nose: { x: number; y: number };
  confidence: number;
}

const DEFAULT_MEASUREMENTS: BodyMeasurements = {
  heightCm: 173,
  weightKg: 69,
  shoulderCm: 44,
  chestCm: 96,
  waistCm: 82,
  hipCm: 96,
  sleeveCm: 61,
  fitPreference: "regular",
};

function fitStatusColor(status: FitStatus): string {
  if (status === "perfect") return "#10B981"; // emerald
  if (status === "snug" || status === "relaxed") return "#F59E0B"; // amber
  return "#F43F5E"; // rose
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function TryOnStudioContent() {
  const params = useSearchParams();
  const initialProductId = params.get("productId") || "";
  const initialSize = (params.get("size") as SizeLabel) || "";

  const { user, addToCart, refreshAuth } = useApp();

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [selectedSize, setSelectedSize] = useState<SizeLabel>("M");

  // MediaPipe PoseLandmarker refs
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const landmarkerRef = useRef<any>(null);
  const [aiEngineStatus, setAiEngineStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const [trackingConfidence, setTrackingConfidence] = useState(0);
  const smoothedPoseRef = useRef<SmoothedBodyPose | null>(null);

  // Garment transparent cutout cache
  const cutoutRef = useRef<GarmentCutoutResult | null>(null);
  const [cutoutReady, setCutoutReady] = useState(false);

  // Camera & canvas refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const uploadedImgRef = useRef<HTMLImageElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);

  // Visual overlays & fine-tuning
  const [mirrorMode, setMirrorMode] = useState<"auto-dress" | "live-ar">("auto-dress");
  const [countdown, setCountdown] = useState<number | null>(null);
  const autoTriggeredRef = useRef(false);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [fineScale, setFineScale] = useState(1.0);
  const [fineYOffset, setFineYOffset] = useState(0);
  const [garmentOpacity, setGarmentOpacity] = useState(0.95);

  // Camera Auto-Measurement Scan
  const [scannedMeasurements, setScannedMeasurements] = useState<Partial<BodyMeasurements> | null>(
    null
  );
  const [savingScan, setSavingScan] = useState(false);
  const [scanSavedMsg, setScanSavedMsg] = useState("");

  // Final AI Try-On Generation
  const [generating, setGenerating] = useState(false);
  const [aiResultImage, setAiResultImage] = useState<string | null>(null);
  const [aiMode, setAiMode] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const measurements: BodyMeasurements = user?.measurements || DEFAULT_MEASUREMENTS;

  // Load products
  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data.products?.length) return;
        setProducts(data.products);
        const found = data.products.find((p: Product) => p.id === initialProductId);
        const chosen: Product = found || data.products[0];
        setSelectedProductId(chosen.id);

        if (initialSize && chosen.sizes.some((s) => s.size === initialSize)) {
          setSelectedSize(initialSize);
        } else {
          const rec = recommendProductFit(measurements, chosen.sizes, chosen.category);
          setSelectedSize(rec.recommendedSize);
        }
      });
    return () => {
      active = false;
    };
  }, [initialProductId, initialSize]);

  // Initialize MediaPipe 33-point PoseLandmarker in browser
  useEffect(() => {
    let cancelled = false;
    const initPose = async () => {
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        const poseLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        });
        if (!cancelled) {
          landmarkerRef.current = poseLandmarker;
          setAiEngineStatus("ready");
        }
      } catch (err) {
        console.warn("MediaPipe GPU init failed, retrying CPU:", err);
        try {
          const vision = await import("@mediapipe/tasks-vision");
          const fileset = await vision.FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
          );
          const poseLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
          });
          if (!cancelled) {
            landmarkerRef.current = poseLandmarker;
            setAiEngineStatus("ready");
          }
        } catch {
          if (!cancelled) setAiEngineStatus("fallback");
        }
      }
    };
    initPose();
    return () => {
      cancelled = true;
    };
  }, []);

  const product = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  );

  const recommendation = useMemo(() => {
    if (!product) return null;
    return recommendProductFit(measurements, product.sizes, product.category);
  }, [product, measurements]);

  const activeSizeSpec = useMemo(
    () => product?.sizes.find((s) => s.size === selectedSize) || product?.sizes[0] || null,
    [product, selectedSize]
  );

  const fitReport: SizeFitReport | null = useMemo(() => {
    if (!product || !activeSizeSpec) return null;
    return evaluateSizeFit(measurements, activeSizeSpec, product.category);
  }, [product, activeSizeSpec, measurements]);

  // Automatically remove studio background & cache crisp transparent cutout whenever product changes
  useEffect(() => {
    if (!product) return;
    let active = true;
    setCutoutReady(false);
    getGarmentCutout(product.imageUrl)
      .then((cutout) => {
        if (active) {
          cutoutRef.current = cutout;
          setCutoutReady(true);
        }
      })
      .catch(() => {
        if (active) setCutoutReady(false);
      });
    return () => {
      active = false;
    };
  }, [product]);

  // Measurement-driven scale multiplier so XS -> M -> XXL visually changes fit on your tracked body
  const measurementFitRatio = useMemo(() => {
    if (!activeSizeSpec || !product) return { widthRatio: 1, heightRatio: 1 };
    const isBottom =
      product.category === "trousers" ||
      product.category === "shorts" ||
      product.category === "denim";
    if (isBottom) {
      const wRatio = Math.min(1.28, Math.max(0.84, activeSizeSpec.waistCm / Math.max(60, measurements.waistCm)));
      const idealLen = measurements.heightCm * (product.category === "shorts" ? 0.27 : 0.59);
      const hRatio = Math.min(1.22, Math.max(0.84, activeSizeSpec.lengthCm / Math.max(35, idealLen)));
      return { widthRatio: wRatio, heightRatio: hRatio };
    }
    const wRatio = Math.min(
      1.3,
      Math.max(0.82, (activeSizeSpec.chestCm / Math.max(70, measurements.chestCm)) * 0.94)
    );
    const idealLen = measurements.heightCm * (product.category === "kurta-tunics" ? 0.54 : 0.42);
    const hRatio = Math.min(1.25, Math.max(0.82, activeSizeSpec.lengthCm / Math.max(55, idealLen)));
    return { widthRatio: wRatio, heightRatio: hRatio };
  }, [activeSizeSpec, product, measurements]);

  // Core canvas renderer: draws video/photo + pose-locked transparent garment + fit tension heatmap
  const renderARFrame = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      source: HTMLVideoElement | HTMLImageElement,
      mirror: boolean,
      pose: SmoothedBodyPose | null
    ) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Draw mirrored camera or uploaded photo with cover framing
      const srcW = source instanceof HTMLVideoElement ? source.videoWidth || 640 : source.naturalWidth;
      const srcH = source instanceof HTMLVideoElement ? source.videoHeight || 480 : source.naturalHeight;
      const scale = Math.max(width / srcW, height / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (width - drawW) / 2;
      const dy = (height - drawH) / 2;

      ctx.save();
      if (mirror) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(source, dx, dy, drawW, drawH);
      ctx.restore();

      const cutout = cutoutRef.current;
      if (!product || !cutout) return;

      const isBottom =
      product.category === "trousers" ||
      product.category === "shorts" ||
      product.category === "denim";

      // 2. Compute pose-anchored transform (or graceful fallback center if no body detected yet)
      let cx = width / 2;
      let topY = isBottom ? height * 0.46 : height * 0.23;
      let targetW = width * 0.54 * measurementFitRatio.widthRatio * fineScale;
      let targetH = (targetW / cutout.aspectRatio) * measurementFitRatio.heightRatio;
      let angleRad = 0;

      if (pose && pose.confidence > 0.35) {
        if (!isBottom) {
          // Top garment anchored to real shoulders & hips
          const ls = pose.leftShoulder;
          const rs = pose.rightShoulder;
          const lh = pose.leftHip;
          const rh = pose.rightHip;

          const shoulderMidX = (ls.x + rs.x) / 2;
          const shoulderMidY = (ls.y + rs.y) / 2;
          const hipMidX = (lh.x + rh.x) / 2;
          const hipMidY = (lh.y + rh.y) / 2;

          const shoulderSpanPx = Math.hypot(ls.x - rs.x, ls.y - rs.y);
          const torsoHeightPx = Math.hypot(hipMidX - shoulderMidX, hipMidY - shoulderMidY);

          // Correct angle regardless of left/right mirror order
          const dxS = ls.x > rs.x ? ls.x - rs.x : rs.x - ls.x;
          const dyS = ls.x > rs.x ? ls.y - rs.y : rs.y - ls.y;
          angleRad = Math.atan2(dyS, dxS);

          // Sleeves extend wider than shoulder bones (typically ~1.95x-2.15x shoulder span)
          const sleeveSpanMultiplier =
            product.category === "hoodies" || product.category === "jackets"
              ? 2.2
              : product.category === "shirts"
                ? 2.15
                : 2.02;

          targetW = Math.max(120, shoulderSpanPx * sleeveSpanMultiplier * measurementFitRatio.widthRatio * fineScale);
          const naturalH = targetW / cutout.aspectRatio;
          const torsoDrivenH = Math.max(140, torsoHeightPx * (product.category === "kurta-tunics" ? 1.62 : 1.32) * measurementFitRatio.heightRatio * fineScale);
          targetH = naturalH * 0.55 + torsoDrivenH * 0.45;

          cx = shoulderMidX * 0.72 + hipMidX * 0.28;
          // Collar sits slightly above the shoulder midpoint
          topY = shoulderMidY - targetH * 0.11 + fineYOffset * 2;
        } else {
          // Trousers / Shorts anchored to real hips & ankles
          const lh = pose.leftHip;
          const rh = pose.rightHip;
          const la = pose.leftAnkle;
          const ra = pose.rightAnkle;

          const hipMidX = (lh.x + rh.x) / 2;
          const hipMidY = (lh.y + rh.y) / 2;
          const ankleMidY = (la.y + ra.y) / 2;
          const hipSpanPx = Math.hypot(lh.x - rh.x, lh.y - rh.y);

          const dxH = lh.x > rh.x ? lh.x - rh.x : rh.x - lh.x;
          const dyH = lh.x > rh.x ? lh.y - rh.y : rh.y - lh.y;
          angleRad = Math.atan2(dyH, dxH);

          targetW = Math.max(110, hipSpanPx * 1.95 * measurementFitRatio.widthRatio * fineScale);
          const legSpanPx = Math.max(140, ankleMidY - hipMidY);
          targetH =
            product.category === "shorts"
              ? legSpanPx * 0.48 * measurementFitRatio.heightRatio * fineScale
              : legSpanPx * 1.04 * measurementFitRatio.heightRatio * fineScale;

          cx = hipMidX;
          topY = hipMidY - targetH * 0.08 + fineYOffset * 2;
        }
      } else {
        topY += fineYOffset * 2;
      }

      // 3. Draw transparent garment cutout ONLY in Live AR mode (in Auto-Dress mode we show clean pose scanner before real AI dressing)
      if (mirrorMode === "live-ar" || !cameraActive) {
        ctx.save();
        ctx.translate(cx, topY + targetH / 2);
        ctx.rotate(angleRad);
        ctx.globalAlpha = garmentOpacity;
        ctx.shadowColor = "rgba(0, 0, 0, 0.34)";
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 10;
        ctx.drawImage(cutout.canvas, -targetW / 2, -targetH / 2, targetW, targetH);
        ctx.restore();
      } else {
        // Clean Magic Mirror target frame in Auto-Dress mode
        ctx.save();
        ctx.strokeStyle =
          pose && pose.confidence >= 0.55 ? "rgba(16, 185, 129, 0.9)" : "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.strokeRect(width * 0.14, height * 0.08, width * 0.72, height * 0.84);
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 4. Optional Live AI Skeleton HUD
      if (showSkeleton && pose && pose.confidence > 0.35) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
        ctx.lineWidth = 2.5;
        const pairs: Array<[{ x: number; y: number }, { x: number; y: number }]> = [
          [pose.leftShoulder, pose.rightShoulder],
          [pose.leftShoulder, pose.leftHip],
          [pose.rightShoulder, pose.rightHip],
          [pose.leftHip, pose.rightHip],
          [pose.leftShoulder, pose.leftElbow],
          [pose.leftElbow, pose.leftWrist],
          [pose.rightShoulder, pose.rightElbow],
          [pose.rightElbow, pose.rightWrist],
        ];
        for (const [a, b] of pairs) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.fillStyle = "#38BDF8";
        for (const pt of [
          pose.leftShoulder,
          pose.rightShoulder,
          pose.leftHip,
          pose.rightHip,
          pose.leftElbow,
          pose.rightElbow,
        ]) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. Optional Live Fit Tension Heatmap Callouts directly on body
      if (showHeatmap && fitReport) {
        ctx.save();
        const drawZoneTag = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          text: string,
          color: string
        ) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);

          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          ctx.font = "600 12px system-ui, -apple-system, sans-serif";
          const tw = ctx.measureText(text).width + 18;
          ctx.fillStyle = "rgba(17, 17, 17, 0.82)";
          ctx.beginPath();
          ctx.roundRect(mx - tw / 2, my - 13, tw, 24, 12);
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = "#FFFFFF";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(text, mx, my - 1);
        };

        const shoulderPart = fitReport.parts.find((p) => p.part === "shoulder");
        const chestPart = fitReport.parts.find((p) => p.part === "chest");
        const waistPart = fitReport.parts.find((p) => p.part === "waist");

        if (pose && pose.confidence > 0.35 && !isBottom) {
          if (shoulderPart) {
            drawZoneTag(
              pose.leftShoulder.x,
              pose.leftShoulder.y,
              pose.rightShoulder.x,
              pose.rightShoulder.y,
              `Shoulder ${shoulderPart.garmentCm}cm · ${shoulderPart.verdict}`,
              fitStatusColor(shoulderPart.status)
            );
          }
          if (chestPart) {
            const cy = lerp(pose.leftShoulder.y, pose.leftHip.y, 0.34);
            drawZoneTag(
              pose.leftShoulder.x,
              cy,
              pose.rightShoulder.x,
              cy,
              `Chest ${chestPart.garmentCm}cm · ${chestPart.verdict}`,
              fitStatusColor(chestPart.status)
            );
          }
          if (waistPart) {
            const wy = lerp(pose.leftShoulder.y, pose.leftHip.y, 0.78);
            drawZoneTag(
              pose.leftHip.x,
              wy,
              pose.rightHip.x,
              wy,
              `Waist ${waistPart.garmentCm}cm · ${waistPart.verdict}`,
              fitStatusColor(waistPart.status)
            );
          }
        } else if (waistPart && pose && pose.confidence > 0.35 && isBottom) {
          drawZoneTag(
            pose.leftHip.x,
            pose.leftHip.y,
            pose.rightHip.x,
            pose.rightHip.y,
            `Waist ${waistPart.garmentCm}cm · ${waistPart.verdict}`,
            fitStatusColor(waistPart.status)
          );
        }
        ctx.restore();
      }
    },
    [
      product,
      measurementFitRatio,
      fineScale,
      fineYOffset,
      garmentOpacity,
      showSkeleton,
      showHeatmap,
      fitReport,
      mirrorMode,
      cameraActive,
    ]
  );

  // Extract & EMA-smooth 33-point MediaPipe landmarks into canvas pixel coordinates
  const updatePoseFromLandmarks = useCallback(
    (landmarks: Landmark[], width: number, height: number, mirror: boolean) => {
      const mapPt = (idx: number) => {
        const lm = landmarks[idx];
        const nx = mirror ? 1 - lm.x : lm.x;
        return { x: nx * width, y: lm.y * height };
      };

      const vis = [11, 12, 23, 24].map((i) => landmarks[i]?.visibility ?? 0.8);
      const confidence = Math.round((vis.reduce((a, b) => a + b, 0) / vis.length) * 100) / 100;

      const raw: SmoothedBodyPose = {
        leftShoulder: mapPt(11),
        rightShoulder: mapPt(12),
        leftElbow: mapPt(13),
        rightElbow: mapPt(14),
        leftWrist: mapPt(15),
        rightWrist: mapPt(16),
        leftHip: mapPt(23),
        rightHip: mapPt(24),
        leftAnkle: mapPt(27),
        rightAnkle: mapPt(28),
        nose: mapPt(0),
        confidence,
      };

      const prev = smoothedPoseRef.current;
      if (!prev) {
        smoothedPoseRef.current = raw;
      } else {
        const alpha = 0.35;
        const smoothPt = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
          x: lerp(a.x, b.x, alpha),
          y: lerp(a.y, b.y, alpha),
        });
        smoothedPoseRef.current = {
          leftShoulder: smoothPt(prev.leftShoulder, raw.leftShoulder),
          rightShoulder: smoothPt(prev.rightShoulder, raw.rightShoulder),
          leftElbow: smoothPt(prev.leftElbow, raw.leftElbow),
          rightElbow: smoothPt(prev.rightElbow, raw.rightElbow),
          leftWrist: smoothPt(prev.leftWrist, raw.leftWrist),
          rightWrist: smoothPt(prev.rightWrist, raw.rightWrist),
          leftHip: smoothPt(prev.leftHip, raw.leftHip),
          rightHip: smoothPt(prev.rightHip, raw.rightHip),
          leftAnkle: smoothPt(prev.leftAnkle, raw.leftAnkle),
          rightAnkle: smoothPt(prev.rightAnkle, raw.rightAnkle),
          nose: smoothPt(prev.nose, raw.nose),
          confidence,
        };
      }
      setTrackingConfidence(Math.round(confidence * 100));
    },
    []
  );

  // Real-time 30fps live camera tracking loop
  useEffect(() => {
    if (!cameraActive || aiResultImage) return;
    let running = true;
    let lastTs = -1;

    const loop = () => {
      if (!running) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2) {
        const w = 720;
        const h = 900;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext("2d")!;

        if (landmarkerRef.current && video.currentTime !== lastTs) {
          lastTs = video.currentTime;
          try {
            const res = landmarkerRef.current.detectForVideo(video, performance.now());
            if (res?.landmarks?.[0]) {
              updatePoseFromLandmarks(res.landmarks[0] as Landmark[], w, h, true);
            } else {
              setTrackingConfidence(0);
            }
          } catch {
            // ignore frame skip
          }
        }

        renderARFrame(ctx, w, h, video, true, smoothedPoseRef.current);
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      running = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraActive, aiResultImage, renderARFrame, updatePoseFromLandmarks]);

  // Re-render uploaded photo whenever garment, size, sliders, or heatmap toggles change
  useEffect(() => {
    if (cameraActive || !uploadedPhoto || !uploadedImgRef.current || aiResultImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 720;
    canvas.height = 900;
    const ctx = canvas.getContext("2d")!;
    renderARFrame(ctx, 720, 900, uploadedImgRef.current, false, smoothedPoseRef.current);
  }, [cameraActive, uploadedPhoto, aiResultImage, cutoutReady, renderARFrame]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    smoothedPoseRef.current = null;
    setTrackingConfidence(0);
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = async () => {
    setCameraError("");
    setUploadedPhoto(null);
    setAiResultImage(null);
    setCountdown(null);
    autoTriggeredRef.current = false;
    smoothedPoseRef.current = null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        "Camera permission blocked or unavailable. Allow camera access or upload a photo below."
      );
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setAiResultImage(null);
    smoothedPoseRef.current = null;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = async () => {
        uploadedImgRef.current = img;
        setUploadedPhoto(dataUrl);

        // Run pose detection on the uploaded photo so the garment locks to the person automatically
        if (landmarkerRef.current) {
          try {
            await landmarkerRef.current.setOptions({ runningMode: "IMAGE" });
            const res = landmarkerRef.current.detect(img);
            if (res?.landmarks?.[0]) {
              updatePoseFromLandmarks(res.landmarks[0] as Landmark[], 720, 900, false);
            }
            await landmarkerRef.current.setOptions({ runningMode: "VIDEO" });
          } catch {
            // fallback gracefully
          }
        }
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = 720;
          canvas.height = 900;
          renderARFrame(canvas.getContext("2d")!, 720, 900, img, false, smoothedPoseRef.current);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Live Camera Body Measurement Scanner (uses known heightCm + tracked pose ratios)
  const handleScanMeasurements = () => {
    const pose = smoothedPoseRef.current;
    if (!pose || pose.confidence < 0.45) {
      setCameraError("Stand back so both shoulders and hips are visible to scan measurements.");
      return;
    }
    setCameraError("");
    const shoulderPx = Math.hypot(
      pose.leftShoulder.x - pose.rightShoulder.x,
      pose.leftShoulder.y - pose.rightShoulder.y
    );
    const hipPx = Math.hypot(pose.leftHip.x - pose.rightHip.x, pose.leftHip.y - pose.rightHip.y);
    const shoulderMidY = (pose.leftShoulder.y + pose.rightShoulder.y) / 2;
    const hipMidY = (pose.leftHip.y + pose.rightHip.y) / 2;
    const torsoPx = Math.max(60, Math.abs(hipMidY - shoulderMidY));

    // Standard anthropometric ratio: shoulder-to-hip torso ≈ 30.5% of standing height
    const cmPerPx = (measurements.heightCm * 0.305) / torsoPx;
    const estShoulder = Math.round(Math.min(56, Math.max(36, shoulderPx * cmPerPx * 1.12)));
    const estChest = Math.round(Math.min(130, Math.max(78, estShoulder * 2.18)));
    const estWaist = Math.round(Math.min(120, Math.max(62, hipPx * cmPerPx * 2.55)));
    const estHip = Math.round(Math.min(135, Math.max(78, estWaist + 13)));

    const armPx =
      Math.hypot(
        pose.leftShoulder.x - pose.leftElbow.x,
        pose.leftShoulder.y - pose.leftElbow.y
      ) +
      Math.hypot(pose.leftElbow.x - pose.leftWrist.x, pose.leftElbow.y - pose.leftWrist.y);
    const estSleeve = Math.round(Math.min(72, Math.max(52, armPx * cmPerPx)));

    setScannedMeasurements({
      shoulderCm: estShoulder,
      chestCm: estChest,
      waistCm: estWaist,
      hipCm: estHip,
      sleeveCm: estSleeve,
    });
    setScanSavedMsg("");
  };

  const handleSaveScannedMeasurements = async () => {
    if (!scannedMeasurements) return;
    if (!user) {
      setCameraError("Sign in first to save scanned measurements to your profile.");
      return;
    }
    setSavingScan(true);
    try {
      const merged: BodyMeasurements = {
        ...measurements,
        ...scannedMeasurements,
      };
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ measurements: merged }),
      });
      if (res.ok) {
        await refreshAuth();
        setScanSavedMsg("Scanned measurements saved to your Fit Profile!");
      }
    } finally {
      setSavingScan(false);
    }
  };

  const handleGenerateAiTryOn = async () => {
    if (!product || !activeSizeSpec) return;
    if (!cameraActive && !uploadedPhoto) {
      setCameraError("Start Live Camera or upload a photo first.");
      return;
    }

    setGenerating(true);
    setAiNote(null);
    setCameraError("");

    try {
      // 1. Clean raw frame at exact 768x1024 (3:4 VITON-HD native resolution)
      const rawCanvas = document.createElement("canvas");
      rawCanvas.width = 768;
      rawCanvas.height = 1024;
      const rawCtx = rawCanvas.getContext("2d")!;
      const source = cameraActive ? videoRef.current : uploadedImgRef.current;
      if (source) {
        const srcW = source instanceof HTMLVideoElement ? source.videoWidth || 640 : source.naturalWidth;
        const srcH = source instanceof HTMLVideoElement ? source.videoHeight || 480 : source.naturalHeight;
        const scale = Math.max(768 / srcW, 1024 / srcH);
        const drawW = srcW * scale;
        const drawH = srcH * scale;
        const dx = (768 - drawW) / 2;
        const dy = (1024 - drawH) / 2;
        if (cameraActive) {
          rawCtx.save();
          rawCtx.translate(768, 0);
          rawCtx.scale(-1, 1);
          rawCtx.drawImage(source, dx, dy, drawW, drawH);
          rawCtx.restore();
        } else {
          rawCtx.drawImage(source, dx, dy, drawW, drawH);
        }
      }
      const rawPhotoDataUrl = rawCanvas.toDataURL("image/jpeg", 0.92);

      // 2. High-precision pose-locked cutout composite from live canvas
      const compositeDataUrl = canvasRef.current
        ? canvasRef.current.toDataURL("image/jpeg", 0.94)
        : rawPhotoDataUrl;

      const res = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          size: selectedSize,
          userImageDataUrl: rawPhotoDataUrl,
          measurements,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCameraError(data.error || "AI Try-On failed.");
        return;
      }

      setAiMode(data.mode);
      setAiNote(data.note || null);
      setAiResultImage(data.generatedImageDataUrl || compositeDataUrl);
    } finally {
      setGenerating(false);
    }
  };

  // Hands-free Auto-Dress countdown when body is locked in front of camera
  useEffect(() => {
    if (
      !cameraActive ||
      mirrorMode !== "auto-dress" ||
      aiResultImage ||
      generating ||
      autoTriggeredRef.current
    ) {
      return;
    }
    if (trackingConfidence < 72) {
      setCountdown(null);
      return;
    }
    if (countdown === null) {
      setCountdown(3);
      return;
    }
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 900);
      return () => clearTimeout(t);
    }
    if (countdown === 0) {
      autoTriggeredRef.current = true;
      setCountdown(null);
      void handleGenerateAiTryOn();
    }
  }, [cameraActive, mirrorMode, trackingConfidence, countdown, aiResultImage, generating]);

  const handleAddToBag = () => {
    if (!product) return;
    addToCart({
      productId: product.id,
      title: product.title,
      brandName: product.brandName,
      imageUrl: product.imageUrl,
      priceLkr: product.priceLkr,
      size: selectedSize,
      quantity: 1,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C85A32]">
              <Sparkles className="w-3.5 h-3.5" />
              Next-Gen 33-Point AI Body Tracking Mirror
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                aiEngineStatus === "ready"
                  ? "bg-emerald-100 text-emerald-800"
                  : aiEngineStatus === "loading"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-zinc-200 text-zinc-700"
              }`}
            >
              {aiEngineStatus === "ready"
                ? "MediaPipe Pose AI Ready"
                : aiEngineStatus === "loading"
                  ? "Loading Pose AI..."
                  : "Manual Calibration Mode"}
            </span>
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#141413] mt-1">
            Precision AI Virtual Try-On Studio
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs bg-white border border-[#E7E4DC] px-4 py-2 rounded-full">
          <Ruler className="w-3.5 h-3.5 text-emerald-700" />
          <span>
            <strong>{measurements.heightCm}cm</strong> · Shoulder{" "}
            <strong>{measurements.shoulderCm}cm</strong> · Chest{" "}
            <strong>{measurements.chestCm}cm</strong> · Waist{" "}
            <strong>{measurements.waistCm}cm</strong>
          </span>
          <Link href="/profile" className="text-[#C85A32] font-semibold underline ml-1">
            Edit
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Live AI Tracking Canvas Mirror */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/5] w-full rounded-3xl overflow-hidden bg-[#111111] border border-[#E7E4DC] shadow-md flex items-center justify-center">
            {/* Hidden video element driving the live canvas */}
            <video ref={videoRef} playsInline muted className="hidden" />

            {aiResultImage ? (
              <>
                <img
                  src={aiResultImage}
                  alt="AI Virtual Try-On Result"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-black/80 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  {aiMode === "gemini-generative"
                    ? "Gemini Photorealistic AI Try-On"
                    : aiMode === "fashn-generative"
                      ? "FASHN AI Photorealistic Try-On"
                      : aiMode === "hf-leffa"
                        ? "AI Dressed — Leffa Virtual Try-On"
                        : aiMode === "hf-ootdiffusion"
                          ? "AI Dressed — OOTDiffusion Try-On"
                          : "33-Point Pose-Locked Cutout Fit-On"}
                </div>
                {fitReport && (
                  <div className="absolute bottom-4 left-4 right-4 p-4 rounded-2xl bg-black/80 backdrop-blur-md text-white flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">
                        {product?.title} — Size {selectedSize}
                      </div>
                      <div className="text-[11px] text-white/80">{fitReport.overallVerdict}</div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-500 text-black text-xs font-bold shrink-0">
                      {fitReport.matchScore}% Fit
                    </span>
                  </div>
                )}
              </>
            ) : cameraActive || uploadedPhoto ? (
              <>
                <canvas ref={canvasRef} className="w-full h-full object-cover" />

                {/* Live Telemetry HUD */}
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="px-3 py-1.5 rounded-full bg-black/75 text-white text-[11px] font-semibold backdrop-blur-md flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        trackingConfidence >= 55 ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                      }`}
                    />
                    {trackingConfidence >= 72
                      ? mirrorMode === "auto-dress"
                        ? `Body Locked (${trackingConfidence}%) · Hold Still & Face Light`
                        : `Body Locked (${trackingConfidence}%) · Size ${selectedSize}`
                      : "Face the light · Keep head, shoulders & waist cleanly in frame"}
                  </div>

                  <div className="px-2.5 py-1 rounded-full bg-black/70 text-emerald-300 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                    {mirrorMode === "auto-dress" ? "AI Auto-Dress" : "Live AR Cutout"}
                  </div>
                </div>

                {/* Hands-Free Countdown Overlay */}
                {countdown !== null && countdown > 0 && mirrorMode === "auto-dress" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/25 pointer-events-none">
                    <div className="w-24 h-24 rounded-full bg-[#C85A32]/90 text-white font-editorial text-5xl font-bold flex items-center justify-center shadow-2xl animate-pulse">
                      {countdown}
                    </div>
                    <div className="mt-3 px-4 py-1.5 rounded-full bg-black/75 text-white text-xs font-semibold">
                      Hold pose — AI will dress you in Size {selectedSize}...
                    </div>
                  </div>
                )}

                {generating && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 backdrop-blur-sm text-white p-6 text-center">
                    <Sparkles className="w-10 h-10 text-amber-400 animate-spin mb-3" />
                    <div className="font-editorial text-xl font-bold">
                      AI is Fitting {product?.brandName} Size {selectedSize} on You...
                    </div>
                    <p className="text-xs text-white/75 mt-1 max-w-xs">
                      Replacing current outfit, draping fabric to your exact measurements &amp;
                      lighting.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center p-8 space-y-4 text-white/80 max-w-sm">
                <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mx-auto">
                  <Camera className="w-8 h-8 text-white" />
                </div>
                <h2 className="font-editorial text-2xl font-bold text-white">
                  33-Point AI Mirror Ready
                </h2>
                <p className="text-xs text-white/70 leading-relaxed">
                  Automatically tracks your shoulders, chest, waist &amp; hips in real time, removes
                  garment backgrounds, tilts with your posture, and shows a live fit-tension heatmap.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-5 py-2.5 rounded-full bg-[#C85A32] text-white text-xs font-semibold hover:bg-[#A64623] transition-colors flex items-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" /> Start Live AI Mirror
                  </button>
                  <label className="px-5 py-2.5 rounded-full bg-white/15 text-white text-xs font-semibold hover:bg-white/25 transition-colors flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-4 h-4" /> Upload Body Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {cameraError}
            </div>
          )}

          {aiNote && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>AI Engine Status:</strong> {aiNote}
            </div>
          )}

          {/* Scanned Measurements Result Banner */}
          {scannedMeasurements && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <ScanLine className="w-4 h-4" /> Camera AI Estimated Body Measurements
                </div>
                <button
                  type="button"
                  disabled={savingScan}
                  onClick={handleSaveScannedMeasurements}
                  className="px-3.5 py-1.5 rounded-full bg-emerald-800 text-white text-[11px] font-semibold hover:bg-emerald-900 disabled:opacity-50"
                >
                  {savingScan ? "Saving..." : "Apply & Save to Profile"}
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                {[
                  { k: "Shoulder", v: scannedMeasurements.shoulderCm },
                  { k: "Chest", v: scannedMeasurements.chestCm },
                  { k: "Waist", v: scannedMeasurements.waistCm },
                  { k: "Hip", v: scannedMeasurements.hipCm },
                  { k: "Sleeve", v: scannedMeasurements.sleeveCm },
                ].map((m) => (
                  <div key={m.k} className="bg-white rounded-xl p-2 border border-emerald-200">
                    <div className="text-[10px] text-[#66635E]">{m.k}</div>
                    <div className="font-bold text-[#141413]">{m.v} cm</div>
                  </div>
                ))}
              </div>
              {scanSavedMsg && <div className="text-xs font-semibold text-emerald-800">{scanSavedMsg}</div>}
            </div>
          )}

          {/* Mirror Controls */}
          <div className="rounded-2xl bg-white border border-[#E7E4DC] p-4 space-y-4">
            {/* Mode Switcher: Hands-Free AI Auto-Dress vs Live AR Cutout */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F0EDE6]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#66635E]">
                Mirror Mode
              </span>
              <div className="inline-flex rounded-full border border-[#D8D4C9] p-0.5 bg-[#FAF9F6] text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setMirrorMode("auto-dress");
                    autoTriggeredRef.current = false;
                    setCountdown(null);
                  }}
                  className={`px-3 py-1 rounded-full transition-colors ${
                    mirrorMode === "auto-dress"
                      ? "bg-[#C85A32] text-white"
                      : "text-[#4A4742] hover:text-[#141413]"
                  }`}
                >
                  AI Auto-Dress (Realistic)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMirrorMode("live-ar");
                    setCountdown(null);
                  }}
                  className={`px-3 py-1 rounded-full transition-colors ${
                    mirrorMode === "live-ar"
                      ? "bg-[#141413] text-white"
                      : "text-[#4A4742] hover:text-[#141413]"
                  }`}
                >
                  Live AR Preview
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!aiResultImage ? (
                <>
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-4 py-2.5 rounded-full border border-[#D8D4C9] text-xs font-semibold flex items-center gap-1.5 hover:border-[#141413]"
                    >
                      <CameraOff className="w-4 h-4" /> Stop
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-4 py-2.5 rounded-full bg-[#141413] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#2B2B28]"
                    >
                      <Camera className="w-4 h-4" /> Live Mirror
                    </button>
                  )}

                  <label className="px-4 py-2.5 rounded-full border border-[#D8D4C9] text-xs font-semibold flex items-center gap-1.5 hover:border-[#141413] cursor-pointer">
                    <Upload className="w-4 h-4" /> Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  {(cameraActive || uploadedPhoto) && (
                    <button
                      type="button"
                      onClick={handleScanMeasurements}
                      className="px-4 py-2.5 rounded-full border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-100"
                    >
                      <ScanLine className="w-4 h-4" /> Scan My Body
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={generating || (!cameraActive && !uploadedPhoto)}
                    onClick={handleGenerateAiTryOn}
                    className="flex-1 min-w-[190px] py-2.5 px-5 rounded-full bg-[#C85A32] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#A64623] transition-colors disabled:opacity-40"
                  >
                    <Sparkles className="w-4 h-4" />
                    {generating ? "Generating AI Fit-On..." : "Capture & Generate AI Fit-On"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setAiResultImage(null);
                      autoTriggeredRef.current = false;
                      setCountdown(null);
                    }}
                    className="px-5 py-2.5 rounded-full border border-[#141413] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#141413] hover:text-white transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" /> Back to Live Mirror
                  </button>
                  <button
                    type="button"
                    onClick={handleAddToBag}
                    className="flex-1 py-2.5 px-5 rounded-full bg-[#C85A32] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#A64623]"
                  >
                    {added ? (
                      <>
                        <Check className="w-4 h-4" /> Added Size {selectedSize} to Bag!
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" /> Add Size {selectedSize} to Bag (
                        {product ? formatLkr(product.priceLkr) : ""})
                      </>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Overlay toggles & fine calibration */}
            {(cameraActive || uploadedPhoto) && !aiResultImage && (
              <div className="pt-3 border-t border-[#F0EDE6] space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHeatmap((v) => !v)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 ${
                      showHeatmap
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-white text-[#4A4742] border-[#D8D4C9]"
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" /> Fit Tension Heatmap
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSkeleton((v) => !v)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 ${
                      showSkeleton
                        ? "bg-sky-700 text-white border-sky-700"
                        : "bg-white text-[#4A4742] border-[#D8D4C9]"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" /> 33-Point AI Skeleton
                  </button>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="flex items-center justify-between text-[#66635E]">
                      <span className="flex items-center gap-1">
                        <Sliders className="w-3 h-3" /> Fine Scale
                      </span>
                      <strong>{Math.round(fineScale * 100)}%</strong>
                    </span>
                    <input
                      type="range"
                      min="0.75"
                      max="1.35"
                      step="0.02"
                      value={fineScale}
                      onChange={(e) => setFineScale(Number(e.target.value))}
                      className="w-full accent-[#C85A32]"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="flex items-center justify-between text-[#66635E]">
                      <span>Neck / Hem Shift</span>
                      <strong>{fineYOffset > 0 ? `+${fineYOffset}` : fineYOffset}</strong>
                    </span>
                    <input
                      type="range"
                      min="-35"
                      max="35"
                      step="1"
                      value={fineYOffset}
                      onChange={(e) => setFineYOffset(Number(e.target.value))}
                      className="w-full accent-[#C85A32]"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="flex items-center justify-between text-[#66635E]">
                      <span>Garment Opacity</span>
                      <strong>{Math.round(garmentOpacity * 100)}%</strong>
                    </span>
                    <input
                      type="range"
                      min="0.5"
                      max="1"
                      step="0.05"
                      value={garmentOpacity}
                      onChange={(e) => setGarmentOpacity(Number(e.target.value))}
                      className="w-full accent-[#C85A32]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Garment Switcher + Live Fit Report */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-white border border-[#E7E4DC] p-5 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#66635E]">
              1. Choose Garment (Auto Background Cutout)
            </div>
            <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProductId(p.id);
                    setAiResultImage(null);
                    const rec = recommendProductFit(measurements, p.sizes, p.category);
                    setSelectedSize(rec.recommendedSize);
                  }}
                  className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                    product?.id === p.id
                      ? "border-[#C85A32] bg-amber-50/60"
                      : "border-[#E7E4DC] hover:border-[#141413]"
                  }`}
                >
                  <img
                    src={p.imageUrl}
                    alt={p.title}
                    className="w-11 h-12 object-cover rounded-lg bg-[#F5F2EB] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-[#C85A32] truncate">
                      {p.brandName}
                    </div>
                    <div className="text-xs font-semibold text-[#141413] line-clamp-1">
                      {p.title}
                    </div>
                    <div className="text-[11px] font-bold text-[#66635E]">
                      {formatLkr(p.priceLkr)}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {product && (
              <div className="pt-3 border-t border-[#F0EDE6] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#66635E]">
                    2. Switch Size Live (Rescales on Body)
                  </span>
                  {recommendation && (
                    <span className="font-semibold text-emerald-800">
                      Best: {recommendation.recommendedSize}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {product.sizes.map((s) => (
                    <button
                      key={s.size}
                      type="button"
                      onClick={() => {
                        setSelectedSize(s.size);
                        setAiResultImage(null);
                      }}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
                        selectedSize === s.size
                          ? "bg-[#141413] text-white border-[#141413]"
                          : "bg-white text-[#141413] border-[#D8D4C9] hover:border-[#141413]"
                      }`}
                    >
                      {s.size}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {fitReport && (
            <FitBreakdownCard
              report={fitReport}
              isRecommended={recommendation?.recommendedSize === selectedSize}
            />
          )}

          {product && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleAddToBag}
                className="flex-1 py-3.5 px-5 rounded-full bg-[#141413] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#C85A32] transition-colors"
              >
                {added ? (
                  <>
                    <Check className="w-4 h-4" /> Added to Bag!
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" /> Add Size {selectedSize} —{" "}
                    {formatLkr(product.priceLkr)}
                  </>
                )}
              </button>
              <Link
                href={`/products/${product.id}`}
                className="px-5 py-3.5 rounded-full border border-[#D8D4C9] bg-white text-sm font-semibold hover:border-[#141413]"
              >
                Details
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TryOnPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto p-10 text-center text-sm">
          Loading Next-Gen AI Try-On Mirror...
        </div>
      }
    >
      <TryOnStudioContent />
    </Suspense>
  );
}
