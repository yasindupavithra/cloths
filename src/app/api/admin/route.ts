import { NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  const db = readDb();
  let totalGmvLkr = 0;
  let totalCommissionLkr = 0;
  let pendingPayoutsLkr = 0;
  let paidPayoutsLkr = 0;

  const sellerStatsMap = new Map<
    string,
    { grossLkr: number; commissionLkr: number; netPayoutLkr: number; unpaidLkr: number; itemCount: number }
  >();

  for (const order of db.orders) {
    for (const item of order.items) {
      totalGmvLkr += item.lineTotalLkr;
      totalCommissionLkr += item.platformCommissionLkr;
      if (item.payoutStatus === "paid") paidPayoutsLkr += item.sellerPayoutLkr;
      else pendingPayoutsLkr += item.sellerPayoutLkr;

      const cur = sellerStatsMap.get(item.sellerId) || {
        grossLkr: 0,
        commissionLkr: 0,
        netPayoutLkr: 0,
        unpaidLkr: 0,
        itemCount: 0,
      };
      cur.grossLkr += item.lineTotalLkr;
      cur.commissionLkr += item.platformCommissionLkr;
      cur.netPayoutLkr += item.sellerPayoutLkr;
      if (item.payoutStatus === "unpaid") cur.unpaidLkr += item.sellerPayoutLkr;
      cur.itemCount += item.quantity;
      sellerStatsMap.set(item.sellerId, cur);
    }
  }

  const sellers = db.sellers.map((s) => ({
    ...s,
    productCount: db.products.filter((p) => p.sellerId === s.id).length,
    stats: sellerStatsMap.get(s.id) || {
      grossLkr: 0,
      commissionLkr: 0,
      netPayoutLkr: 0,
      unpaidLkr: 0,
      itemCount: 0,
    },
  }));

  return NextResponse.json({
    settings: db.settings,
    metrics: {
      totalGmvLkr,
      totalCommissionLkr,
      pendingPayoutsLkr,
      paidPayoutsLkr,
      totalOrders: db.orders.length,
      totalCustomers: db.users.filter((u) => u.role === "customer").length,
      totalProducts: db.products.length,
      approvedSellers: db.sellers.filter((s) => s.status === "approved").length,
      pendingSellers: db.sellers.filter((s) => s.status === "pending").length,
    },
    sellers,
    orders: db.orders,
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  const body = (await request.json()) as {
    defaultCommissionRate?: number;
    deliveryFeeLkr?: number;
    sellerId?: string;
    sellerStatus?: "pending" | "approved" | "suspended";
    customCommissionRate?: number | null;
    markSellerPaid?: string;
  };

  const db = readDb();

  if (body.defaultCommissionRate !== undefined) {
    const rate = Number(body.defaultCommissionRate);
    if (rate >= 0 && rate <= 50) {
      db.settings.defaultCommissionRate = rate;
    }
  }

  if (body.deliveryFeeLkr !== undefined) {
    const fee = Number(body.deliveryFeeLkr);
    if (fee >= 0) {
      db.settings.deliveryFeeLkr = fee;
    }
  }

  if (body.sellerId) {
    const seller = db.sellers.find((s) => s.id === body.sellerId);
    if (seller) {
      if (body.sellerStatus) seller.status = body.sellerStatus;
      if (body.customCommissionRate === null) {
        delete seller.customCommissionRate;
      } else if (body.customCommissionRate !== undefined) {
        seller.customCommissionRate = Number(body.customCommissionRate);
      }
    }
  }

  if (body.markSellerPaid) {
    for (const order of db.orders) {
      for (const item of order.items) {
        if (item.sellerId === body.markSellerPaid) {
          item.payoutStatus = "paid";
        }
      }
    }
  }

  writeDb(db);
  return NextResponse.json({ ok: true, settings: db.settings });
}
