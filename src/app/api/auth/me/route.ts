import { NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { readDb, writeDb } from "@/lib/db";
import type { BodyMeasurements } from "@/types";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, sellerShop: null });
  }
  const db = readDb();
  const sellerShop = db.sellers.find((s) => s.userId === user.id) || null;
  return NextResponse.json({ user, sellerShop });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      measurements?: BodyMeasurements;
      name?: string;
      phone?: string;
    };
    const db = readDb();
    const idx = db.users.findIndex((u) => u.id === user.id);
    if (idx === -1) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (body.name?.trim()) db.users[idx].name = body.name.trim();
    if (body.phone !== undefined) db.users[idx].phone = body.phone.trim();
    if (body.measurements) {
      db.users[idx].measurements = {
        heightCm: Number(body.measurements.heightCm),
        weightKg: Number(body.measurements.weightKg),
        shoulderCm: Number(body.measurements.shoulderCm),
        chestCm: Number(body.measurements.chestCm),
        waistCm: Number(body.measurements.waistCm),
        hipCm: Number(body.measurements.hipCm),
        sleeveCm: Number(body.measurements.sleeveCm),
        fitPreference: body.measurements.fitPreference || "regular",
      };
    }
    writeDb(db);
    return NextResponse.json({ user: toPublicUser(db.users[idx]) });
  } catch (err) {
    console.error("Update profile error:", err);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
