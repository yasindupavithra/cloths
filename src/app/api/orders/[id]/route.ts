import { NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { FulfillmentStatus } from "@/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "seller" && user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as {
    itemId: string;
    fulfillmentStatus?: FulfillmentStatus;
    payoutStatus?: "unpaid" | "paid";
  };

  const db = readDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const item = order.items.find((i) => i.id === body.itemId);
  if (!item) {
    return NextResponse.json({ error: "Order item not found." }, { status: 404 });
  }

  if (user.role === "seller") {
    const sellerShop = db.sellers.find((s) => s.userId === user.id);
    if (!sellerShop || sellerShop.id !== item.sellerId) {
      return NextResponse.json({ error: "Cannot modify another brand's order item." }, { status: 403 });
    }
    if (body.fulfillmentStatus) {
      item.fulfillmentStatus = body.fulfillmentStatus;
    }
  } else {
    if (body.fulfillmentStatus) item.fulfillmentStatus = body.fulfillmentStatus;
    if (body.payoutStatus) item.payoutStatus = body.payoutStatus;
  }

  writeDb(db);
  return NextResponse.json({ order });
}
