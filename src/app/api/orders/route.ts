import { NextResponse } from "next/server";
import crypto from "crypto";
import { readDb, writeDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { Order, OrderItem, PaymentMethod, SizeLabel } from "@/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = readDb();

  if (user.role === "admin") {
    return NextResponse.json({ orders: db.orders });
  }

  if (user.role === "seller") {
    const sellerShop = db.sellers.find((s) => s.userId === user.id);
    if (!sellerShop) return NextResponse.json({ orders: [], sellerProducts: [] });

    const relevantOrders = db.orders
      .map((order) => ({
        ...order,
        items: order.items.filter((i) => i.sellerId === sellerShop.id),
      }))
      .filter((order) => order.items.length > 0);

    const sellerProducts = db.products.filter((p) => p.sellerId === sellerShop.id);
    return NextResponse.json({
      orders: relevantOrders,
      sellerShop,
      sellerProducts,
      settings: db.settings,
    });
  }

  const customerOrders = db.orders.filter((o) => o.customerId === user.id);
  return NextResponse.json({ orders: customerOrders });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to place an order." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      customerName: string;
      customerPhone: string;
      shippingAddress: string;
      district: string;
      paymentMethod: PaymentMethod;
      items: Array<{ productId: string; size: SizeLabel; quantity: number }>;
    };

    if (!body.items?.length || !body.shippingAddress?.trim() || !body.customerPhone?.trim()) {
      return NextResponse.json(
        { error: "Cart items, phone number, and shipping address are required." },
        { status: 400 }
      );
    }

    const db = readDb();
    const orderItems: OrderItem[] = [];
    let subtotalLkr = 0;
    let totalCommissionLkr = 0;

    for (const reqItem of body.items) {
      const product = db.products.find((p) => p.id === reqItem.productId);
      if (!product) {
        return NextResponse.json({ error: `Product not found: ${reqItem.productId}` }, { status: 404 });
      }
      const sizeRow = product.sizes.find((s) => s.size === reqItem.size);
      if (!sizeRow || sizeRow.stock < reqItem.quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for ${product.title} (${reqItem.size}).` },
          { status: 400 }
        );
      }

      const seller = db.sellers.find((s) => s.id === product.sellerId);
      const commissionRate =
        seller?.customCommissionRate !== undefined
          ? seller.customCommissionRate
          : db.settings.defaultCommissionRate;

      const lineTotalLkr = product.priceLkr * reqItem.quantity;
      const platformCommissionLkr = Math.round((lineTotalLkr * commissionRate) / 100);
      const sellerPayoutLkr = lineTotalLkr - platformCommissionLkr;

      sizeRow.stock -= reqItem.quantity;
      subtotalLkr += lineTotalLkr;
      totalCommissionLkr += platformCommissionLkr;

      orderItems.push({
        id: `oi_${crypto.randomBytes(5).toString("hex")}`,
        productId: product.id,
        productTitle: product.title,
        productImage: product.imageUrl,
        colorHex: product.colorHex,
        category: product.category,
        sellerId: product.sellerId,
        brandName: product.brandName,
        size: reqItem.size,
        quantity: reqItem.quantity,
        unitPriceLkr: product.priceLkr,
        lineTotalLkr,
        commissionRate,
        platformCommissionLkr,
        sellerPayoutLkr,
        fulfillmentStatus: "pending",
        payoutStatus: "unpaid",
      });
    }

    const deliveryFeeLkr = db.settings.deliveryFeeLkr;
    const order: Order = {
      id: `ORD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: user.id,
      customerName: (body.customerName || user.name).trim(),
      customerPhone: body.customerPhone.trim(),
      shippingAddress: body.shippingAddress.trim(),
      district: body.district || "Colombo",
      paymentMethod: body.paymentMethod || "cod",
      items: orderItems,
      subtotalLkr,
      deliveryFeeLkr,
      totalLkr: subtotalLkr + deliveryFeeLkr,
      totalCommissionLkr,
      createdAt: new Date().toISOString(),
    };

    db.orders.unshift(order);
    writeDb(db);

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Checkout failed." }, { status: 500 });
  }
}
