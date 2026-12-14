import { NextResponse } from "next/server";
import crypto from "crypto";
import { readDb, writeDb } from "@/lib/db";
import { createSessionCookie, hashPassword, toPublicUser } from "@/lib/auth";
import type { BodyMeasurements, Role, SellerShop, User } from "@/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      email,
      phone,
      password,
      role = "customer",
      measurements,
      brandName,
      city,
      description,
      bankName,
      bankAccountNumber,
      bankAccountName,
    } = body as {
      name: string;
      email: string;
      phone: string;
      password: string;
      role?: Role;
      measurements?: BodyMeasurements;
      brandName?: string;
      city?: string;
      description?: string;
      bankName?: string;
      bankAccountNumber?: string;
      bankAccountName?: string;
    };

    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, and a password of at least 6 characters are required." },
        { status: 400 }
      );
    }

    const db = readDb();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const safeRole: Role = role === "seller" ? "seller" : "customer";

    if (safeRole === "customer") {
      if (
        !measurements ||
        !measurements.heightCm ||
        !measurements.shoulderCm ||
        !measurements.chestCm ||
        !measurements.waistCm ||
        !measurements.sleeveCm
      ) {
        return NextResponse.json(
          { error: "Please include all required body measurements (height, shoulder, chest, waist, sleeve)." },
          { status: 400 }
        );
      }
    }

    if (safeRole === "seller" && !brandName?.trim()) {
      return NextResponse.json({ error: "Brand / Shop name is required for seller accounts." }, { status: 400 });
    }

    const now = new Date().toISOString();
    const userId = `usr_${crypto.randomBytes(6).toString("hex")}`;
    const newUser: User = {
      id: userId,
      name: name.trim(),
      email: normalizedEmail,
      phone: (phone || "").trim(),
      passwordHash: hashPassword(password),
      role: safeRole,
      measurements:
        safeRole === "customer" && measurements
          ? {
              heightCm: Number(measurements.heightCm),
              weightKg: Number(measurements.weightKg || 65),
              shoulderCm: Number(measurements.shoulderCm),
              chestCm: Number(measurements.chestCm),
              waistCm: Number(measurements.waistCm),
              hipCm: Number(measurements.hipCm || measurements.waistCm + 12),
              sleeveCm: Number(measurements.sleeveCm),
              fitPreference: measurements.fitPreference || "regular",
            }
          : undefined,
      createdAt: now,
    };

    db.users.push(newUser);

    let sellerShop: SellerShop | undefined;
    if (safeRole === "seller" && brandName) {
      const slug = brandName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      sellerShop = {
        id: `sel_${crypto.randomBytes(5).toString("hex")}`,
        userId,
        brandName: brandName.trim(),
        slug: `${slug}-${crypto.randomBytes(2).toString("hex")}`,
        city: (city || "Colombo").trim(),
        description: (description || "Sri Lankan unisex clothing brand.").trim(),
        status: "pending",
        bankName: (bankName || "Commercial Bank").trim(),
        bankAccountNumber: (bankAccountNumber || "").trim(),
        bankAccountName: (bankAccountName || name).trim(),
        createdAt: now,
      };
      db.sellers.push(sellerShop);
    }

    writeDb(db);
    await createSessionCookie(userId);

    return NextResponse.json({
      user: toPublicUser(newUser),
      sellerShop: sellerShop || null,
    });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
