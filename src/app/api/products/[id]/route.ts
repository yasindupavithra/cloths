import { NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = readDb();
  const product = db.products.find((p) => p.id === id);
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }
  const seller = db.sellers.find((s) => s.id === product.sellerId) || null;
  const approvedSellerIds = new Set(
    db.sellers.filter((s) => s.status === "approved").map((s) => s.id)
  );
  const isBottom =
    product.category === "trousers" ||
    product.category === "shorts" ||
    product.category === "denim";

  const outfitPairings = db.products
    .filter((p) => {
      if (p.id === product.id || !approvedSellerIds.has(p.sellerId)) return false;
      const pIsBottom =
        p.category === "trousers" || p.category === "shorts" || p.category === "denim";
      return isBottom ? !pIsBottom : pIsBottom || p.category === "jackets";
    })
    .slice(0, 2);

  return NextResponse.json({ product, seller, outfitPairings });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "seller" && user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const db = readDb();
  const product = db.products.find((p) => p.id === id);
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  if (user.role === "seller") {
    const sellerShop = db.sellers.find((s) => s.userId === user.id);
    if (!sellerShop || sellerShop.id !== product.sellerId) {
      return NextResponse.json({ error: "You can only delete your own brand's products." }, { status: 403 });
    }
  }

  db.products = db.products.filter((p) => p.id !== id);
  writeDb(db);
  return NextResponse.json({ ok: true });
}
