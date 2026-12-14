import { NextResponse } from "next/server";
import crypto from "crypto";
import { readDb, writeDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { garmentSvgDataUri } from "@/lib/garment-art";
import type { GarmentSizeMeasurement, Product, ProductCategory } from "@/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const category = searchParams.get("category") || "";
  const sellerId = searchParams.get("sellerId") || "";
  const maxPrice = Number(searchParams.get("maxPrice") || 0);

  const db = readDb();
  const approvedSellerIds = new Set(
    db.sellers.filter((s) => s.status === "approved").map((s) => s.id)
  );

  let items = db.products.filter((p) => approvedSellerIds.has(p.sellerId));

  if (q) {
    items = items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.fabric.toLowerCase().includes(q) ||
        p.colorName.toLowerCase().includes(q)
    );
  }
  if (category && category !== "all") {
    items = items.filter((p) => p.category === category);
  }
  if (sellerId && sellerId !== "all") {
    items = items.filter((p) => p.sellerId === sellerId);
  }
  if (maxPrice > 0) {
    items = items.filter((p) => p.priceLkr <= maxPrice);
  }

  const brands = db.sellers
    .filter((s) => s.status === "approved")
    .map((s) => ({ id: s.id, brandName: s.brandName, city: s.city }));

  return NextResponse.json({
    products: items,
    brands,
    settings: db.settings,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "seller" && user.role !== "admin")) {
    return NextResponse.json({ error: "Seller authentication required." }, { status: 403 });
  }

  try {
    const db = readDb();
    const sellerShop = db.sellers.find((s) => s.userId === user.id);
    if (user.role === "seller") {
      if (!sellerShop) {
        return NextResponse.json({ error: "Seller shop not found." }, { status: 404 });
      }
      if (sellerShop.status !== "approved") {
        return NextResponse.json(
          { error: "Your brand shop is pending Super Admin approval before listing products." },
          { status: 403 }
        );
      }
    }

    const body = (await request.json()) as {
      title: string;
      description: string;
      category: ProductCategory;
      priceLkr: number;
      imageUrl?: string;
      colorHex: string;
      colorName: string;
      fabric: string;
      stretchLevel?: "none" | "slight" | "high";
      garmentCut?: "slim" | "regular" | "boxy" | "oversized" | "relaxed";
      shrinkagePct?: number;
      sizes: GarmentSizeMeasurement[];
    };

    if (!body.title?.trim() || !body.priceLkr || !body.sizes?.length) {
      return NextResponse.json(
        { error: "Title, price (LKR), and at least one size with exact measurements are required." },
        { status: 400 }
      );
    }

    const targetSeller = sellerShop || db.sellers[0];
    const cleanImage =
      body.imageUrl?.trim() || garmentSvgDataUri(body.category, body.colorHex || "#1F2937");

    const newProduct: Product = {
      id: `prd_${crypto.randomBytes(5).toString("hex")}`,
      sellerId: targetSeller.id,
      brandName: targetSeller.brandName,
      title: body.title.trim(),
      description: (body.description || "").trim(),
      category: body.category || "t-shirts",
      priceLkr: Number(body.priceLkr),
      imageUrl: cleanImage,
      colorHex: body.colorHex || "#1F2937",
      colorName: (body.colorName || "Classic").trim(),
      fabric: (body.fabric || "100% Cotton").trim(),
      stretchLevel: body.stretchLevel || "slight",
      garmentCut: body.garmentCut || "regular",
      shrinkagePct: Number(body.shrinkagePct ?? 2),
      sizes: body.sizes.map((s) => ({
        size: s.size,
        shoulderCm: Number(s.shoulderCm || 0),
        chestCm: Number(s.chestCm || 0),
        waistCm: Number(s.waistCm || 0),
        sleeveCm: Number(s.sleeveCm || 0),
        lengthCm: Number(s.lengthCm || 0),
        stock: Number(s.stock || 0),
      })),
      featured: false,
      createdAt: new Date().toISOString(),
    };

    db.products.unshift(newProduct);
    writeDb(db);

    return NextResponse.json({ product: newProduct }, { status: 201 });
  } catch (err) {
    console.error("Create product error:", err);
    return NextResponse.json({ error: "Failed to create product." }, { status: 500 });
  }
}
