import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { DatabaseSchema, GarmentSizeMeasurement } from "@/types";
import { garmentSvgDataUri } from "./garment-art";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "fiton-data")
    : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

function makePasswordHash(password: string): string {
  const salt = "fiton_seed_salt_01";
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function standardTopSizes(
  baseShoulder: number,
  baseChest: number,
  baseWaist: number,
  baseSleeve: number,
  baseLength: number
): GarmentSizeMeasurement[] {
  const specs: Array<{ size: GarmentSizeMeasurement["size"]; step: number; stock: number }> = [
    { size: "XS", step: -2, stock: 8 },
    { size: "S", step: -1, stock: 14 },
    { size: "M", step: 0, stock: 22 },
    { size: "L", step: 1, stock: 18 },
    { size: "XL", step: 2, stock: 12 },
    { size: "XXL", step: 3, stock: 6 },
  ];
  return specs.map(({ size, step, stock }) => ({
    size,
    shoulderCm: baseShoulder + step * 2,
    chestCm: baseChest + step * 6,
    waistCm: baseWaist + step * 6,
    sleeveCm: baseSleeve + step * 1.5,
    lengthCm: baseLength + step * 2,
    stock,
  }));
}

function standardTrouserSizes(): GarmentSizeMeasurement[] {
  return [
    { size: "XS", shoulderCm: 0, chestCm: 0, waistCm: 72, sleeveCm: 0, lengthCm: 97, stock: 7 },
    { size: "S", shoulderCm: 0, chestCm: 0, waistCm: 78, sleeveCm: 0, lengthCm: 99, stock: 14 },
    { size: "M", shoulderCm: 0, chestCm: 0, waistCm: 84, sleeveCm: 0, lengthCm: 101, stock: 20 },
    { size: "L", shoulderCm: 0, chestCm: 0, waistCm: 90, sleeveCm: 0, lengthCm: 103, stock: 16 },
    { size: "XL", shoulderCm: 0, chestCm: 0, waistCm: 96, sleeveCm: 0, lengthCm: 105, stock: 10 },
    { size: "XXL", shoulderCm: 0, chestCm: 0, waistCm: 102, sleeveCm: 0, lengthCm: 106, stock: 5 },
  ];
}

function standardShortsSizes(): GarmentSizeMeasurement[] {
  return [
    { size: "XS", shoulderCm: 0, chestCm: 0, waistCm: 70, sleeveCm: 0, lengthCm: 44, stock: 10 },
    { size: "S", shoulderCm: 0, chestCm: 0, waistCm: 76, sleeveCm: 0, lengthCm: 45, stock: 18 },
    { size: "M", shoulderCm: 0, chestCm: 0, waistCm: 82, sleeveCm: 0, lengthCm: 47, stock: 25 },
    { size: "L", shoulderCm: 0, chestCm: 0, waistCm: 88, sleeveCm: 0, lengthCm: 48, stock: 20 },
    { size: "XL", shoulderCm: 0, chestCm: 0, waistCm: 94, sleeveCm: 0, lengthCm: 50, stock: 12 },
    { size: "XXL", shoulderCm: 0, chestCm: 0, waistCm: 100, sleeveCm: 0, lengthCm: 51, stock: 8 },
  ];
}

function createSeedDb(): DatabaseSchema {
  const now = new Date().toISOString();

  const adminUser = {
    id: "usr_admin_1",
    name: "FitOn Platform Owner",
    email: "admin@fiton.lk",
    phone: "0771000001",
    passwordHash: makePasswordHash("admin123"),
    role: "admin" as const,
    createdAt: now,
  };

  const customerUser = {
    id: "usr_cust_1",
    name: "Kasun Perera",
    email: "kasun@fiton.lk",
    phone: "0772345678",
    passwordHash: makePasswordHash("customer123"),
    role: "customer" as const,
    measurements: {
      heightCm: 173,
      weightKg: 69,
      shoulderCm: 44,
      chestCm: 96,
      waistCm: 82,
      hipCm: 96,
      sleeveCm: 61,
      fitPreference: "regular" as const,
    },
    createdAt: now,
  };

  const seller1User = {
    id: "usr_seller_1",
    name: "Nimali Fernando",
    email: "seller@colomboloom.lk",
    phone: "0773456789",
    passwordHash: makePasswordHash("seller123"),
    role: "seller" as const,
    createdAt: now,
  };

  const seller2User = {
    id: "usr_seller_2",
    name: "Ravindu Bandara",
    email: "hello@kandystreet.lk",
    phone: "0774567890",
    passwordHash: makePasswordHash("seller123"),
    role: "seller" as const,
    createdAt: now,
  };

  const seller3User = {
    id: "usr_seller_3",
    name: "Dilshan Jayawardena",
    email: "studio@gallelinen.lk",
    phone: "0775678901",
    passwordHash: makePasswordHash("seller123"),
    role: "seller" as const,
    createdAt: now,
  };

  const seller4User = {
    id: "usr_seller_mireo",
    name: "MIREO Studio Sri Lanka",
    email: "studio@mireo.lk",
    phone: "0776789012",
    passwordHash: makePasswordHash("seller123"),
    role: "seller" as const,
    createdAt: now,
  };

  const sellers = [
    {
      id: "sel_mireo",
      userId: seller4User.id,
      brandName: "MIREO",
      slug: "mireo",
      city: "Colombo 03",
      description:
        "Wear The Better You — Premium Sri Lankan unisex streetwear, oversized essentials, cargo trousers, and athletic gym wear.",
      status: "approved" as const,
      bankName: "Commercial Bank",
      bankAccountNumber: "8009988776",
      bankAccountName: "MIREO Apparel (Pvt) Ltd",
      createdAt: now,
    },
    {
      id: "sel_colombo_loom",
      userId: seller1User.id,
      brandName: "Colombo Loom",
      slug: "colombo-loom",
      city: "Colombo 07",
      description: "Contemporary Sri Lankan unisex essentials crafted with breathable combed cotton.",
      status: "approved" as const,
      bankName: "Commercial Bank",
      bankAccountNumber: "8001234567",
      bankAccountName: "Colombo Loom (Pvt) Ltd",
      createdAt: now,
    },
    {
      id: "sel_kandy_street",
      userId: seller2User.id,
      brandName: "Kandy Streetwear",
      slug: "kandy-streetwear",
      city: "Kandy",
      description: "Heavyweight unisex streetwear hoodies, overshirts, and utility silhouettes.",
      status: "approved" as const,
      bankName: "Sampath Bank",
      bankAccountNumber: "1009876543",
      bankAccountName: "Kandy Streetwear Studio",
      createdAt: now,
    },
    {
      id: "sel_galle_linen",
      userId: seller3User.id,
      brandName: "Galle Linen Co.",
      slug: "galle-linen-co",
      city: "Galle",
      description: "Coastal unisex linen shirts, kurtas, and relaxed trousers tailored for tropical weather.",
      status: "approved" as const,
      bankName: "Hatton National Bank",
      bankAccountNumber: "0045678912",
      bankAccountName: "Galle Linen Co.",
      createdAt: now,
    },
  ];

  const products = [
    {
      id: "prd_mireo_1",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Signature Oversized Drop-Shoulder Tee — Obsidian Black",
      description:
        "260 GSM ultra-comfort combed cotton oversized unisex tee with embroidered MIREO chest mark. Long-lasting modern streetwear silhouette.",
      category: "t-shirts" as const,
      priceLkr: 4200,
      imageUrl: "/images/mireo/tee-black.jpg",
      colorHex: "#121212",
      colorName: "Obsidian Black",
      fabric: "100% Premium Heavyweight Cotton (260 GSM)",
      sizes: standardTopSizes(48, 108, 106, 23, 72),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_mireo_2",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Essential Oversized Unisex Tee — Warm Bone",
      description:
        "Clean luxury stone-beige oversized unisex tee with minimalist left-chest MIREO branding. Breathable all-day tropical comfort.",
      category: "t-shirts" as const,
      priceLkr: 4200,
      imageUrl: "/images/mireo/tee-sand.jpg",
      colorHex: "#DDD5CA",
      colorName: "Warm Bone",
      fabric: "100% Premium Heavyweight Cotton (260 GSM)",
      sizes: standardTopSizes(48, 108, 106, 23, 72),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_mireo_3",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Wide-Leg Utility Cargo Trousers",
      description:
        "Relaxed wide-leg unisex cargo trousers with adjustable drawstring waistband, deep utility flap pockets, and embroidered M mark.",
      category: "trousers" as const,
      priceLkr: 6900,
      imageUrl: "/images/mireo/cargo-black.jpg",
      colorHex: "#141414",
      colorName: "Stealth Black",
      fabric: "Heavyweight Stretch Cotton Twill",
      sizes: standardTrouserSizes(),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_mireo_4",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Street & Active Drawstring Shorts",
      description:
        "Ultra-comfort unisex cotton fleece street shorts with deep side pockets, matte drawstrings, and crisp embroidered M emblem.",
      category: "shorts" as const,
      priceLkr: 3600,
      imageUrl: "/images/mireo/shorts-black.jpg",
      colorHex: "#161616",
      colorName: "Jet Black",
      fabric: "300 GSM Loopback Cotton",
      sizes: standardShortsSizes(),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_mireo_5",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Stealth Heavyweight Unisex Hoodie",
      description:
        "380 GSM double-lined hood pullover in matte black with structured drop shoulders and subtle white MIREO chest branding.",
      category: "hoodies" as const,
      priceLkr: 8500,
      imageUrl: "/images/mireo/hoodie-black.jpg",
      colorHex: "#111111",
      colorName: "Matte Onyx",
      fabric: "380 GSM Brushed Cotton Terry",
      sizes: standardTopSizes(49, 112, 110, 63, 73),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_mireo_6",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Boxy Structured Zip Overshirt Jacket",
      description:
        "Sharp-collared matte black unisex zip jacket engineered for effortless layering over oversized tees and cargos.",
      category: "jackets" as const,
      priceLkr: 9800,
      imageUrl: "/images/mireo/jacket-black.jpg",
      colorHex: "#181818",
      colorName: "Carbon Black",
      fabric: "Weather-Resistant Matte Cotton Twill",
      sizes: standardTopSizes(48, 110, 108, 63, 71),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_mireo_7",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Performance Gym Wear Set — Train & Perform",
      description:
        "Breathable, lightweight athletic unisex gym tee paired with freedom-of-movement cargo performance joggers. Adjustable drawstring & deep phone pockets.",
      category: "gym-wear" as const,
      priceLkr: 7400,
      imageUrl: "/images/mireo/gym-wear.jpg",
      colorHex: "#101010",
      colorName: "Performance Black",
      fabric: "4-Way Stretch Breathable Dry-Fit Blend",
      sizes: standardTopSizes(45, 100, 96, 21, 70),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_new_1",
      sellerId: "sel_colombo_loom",
      brandName: "Colombo Loom",
      title: "Emerald Knitted Johnny-Collar Unisex Polo",
      description:
        "Breathable textured open-collar knit polo crafted for smart-casual Colombo evenings. Ribbed cuffs and clean structured silhouette.",
      category: "polos" as const,
      priceLkr: 5400,
      imageUrl: "/images/collection/polo-emerald.jpg",
      colorHex: "#1B4332",
      colorName: "Forest Emerald",
      fabric: "100% Combed Cotton Ribbed Knit",
      sizes: standardTopSizes(45, 102, 98, 22, 70),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_new_2",
      sellerId: "sel_kandy_street",
      brandName: "Kandy Streetwear",
      title: "Washed Charcoal Baggy Selvedge Denim Jeans",
      description:
        "Modern unisex relaxed straight-leg denim in vintage washed charcoal with matte silver hardware and 5-pocket construction.",
      category: "denim" as const,
      priceLkr: 7800,
      imageUrl: "/images/collection/denim-charcoal.jpg",
      colorHex: "#2B2D2F",
      colorName: "Washed Charcoal",
      fabric: "13oz Cotton Selvedge Denim",
      sizes: standardTrouserSizes(),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_new_3",
      sellerId: "sel_galle_linen",
      brandName: "Galle Linen Co.",
      title: "Cuban Camp-Collar Pure Linen Resort Shirt",
      description:
        "Airy sandstone-ivory unisex Cuban collar shirt tailored from slub tropical linen with genuine mother-of-pearl buttons.",
      category: "shirts" as const,
      priceLkr: 6100,
      imageUrl: "/images/collection/linen-resort.jpg",
      colorHex: "#E5DDD0",
      colorName: "Sandstone Ivory",
      fabric: "100% Pure Tropical Slub Linen",
      sizes: standardTopSizes(46, 106, 104, 23, 73),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_new_4",
      sellerId: "sel_kandy_street",
      brandName: "Kandy Streetwear",
      title: "Midnight & Cream Minimalist Varsity Bomber",
      description:
        "Structured unisex varsity jacket featuring a midnight-navy wool-blend body, warm cream sleeves, striped ribbed trim, and matte snap closures.",
      category: "jackets" as const,
      priceLkr: 11900,
      imageUrl: "/images/collection/varsity-navy.jpg",
      colorHex: "#172033",
      colorName: "Midnight & Cream",
      fabric: "Melton Wool Blend / Soft Twill Sleeves",
      sizes: standardTopSizes(48, 112, 108, 63, 70),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_new_5",
      sellerId: "sel_galle_linen",
      brandName: "Galle Linen Co.",
      title: "Ceylon Handloom Mandarin-Collar Kurta Tunic",
      description:
        "Contemporary Sri Lankan handloom linen kurta in cinnamon terracotta with concealed placket and subtle artisanal cuff border.",
      category: "kurta-tunics" as const,
      priceLkr: 6600,
      imageUrl: "/images/collection/kurta-terracotta.jpg",
      colorHex: "#9A4832",
      colorName: "Cinnamon Terracotta",
      fabric: "100% Sri Lankan Handloom Linen-Cotton",
      sizes: standardTopSizes(46, 106, 108, 62, 92),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_new_6",
      sellerId: "sel_mireo",
      brandName: "MIREO",
      title: "MIREO Ash-Grey Heavyweight Waffle Quarter-Zip",
      description:
        "Boxy drop-shoulder unisex waffle-knit overshirt polo with brushed metallic quarter-zip collar. Effortless day-to-night layer.",
      category: "co-ords" as const,
      priceLkr: 5900,
      imageUrl: "/images/collection/waffle-ash.jpg",
      colorHex: "#9CA3AF",
      colorName: "Cool Ash Grey",
      fabric: "320 GSM Heavyweight Waffle Cotton Knit",
      sizes: standardTopSizes(48, 110, 108, 24, 72),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_1",
      sellerId: "sel_colombo_loom",
      brandName: "Colombo Loom",
      title: "Ceylon Heavyweight Unisex Crew Tee",
      description:
        "240 GSM combed organic Sri Lankan cotton tee with structured collar and clean drape. Engineered for tropical comfort.",
      category: "t-shirts" as const,
      priceLkr: 3450,
      imageUrl: garmentSvgDataUri("t-shirts", "#1F2937"),
      colorHex: "#1F2937",
      colorName: "Charcoal Slate",
      fabric: "100% Combed Cotton (240 GSM)",
      sizes: standardTopSizes(46, 104, 102, 22, 71),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_2",
      sellerId: "sel_galle_linen",
      brandName: "Galle Linen Co.",
      title: "Fort Breeze Pure Linen Button Shirt",
      description:
        "Breathable hand-finished linen unisex shirt with mother-of-pearl buttons. Ideal for Colombo heat and smart-casual evenings.",
      category: "shirts" as const,
      priceLkr: 5800,
      imageUrl: garmentSvgDataUri("shirts", "#D6C6B2"),
      colorHex: "#D6C6B2",
      colorName: "Warm Sand",
      fabric: "100% Pure European-Loom Linen",
      sizes: standardTopSizes(45.5, 105, 102, 62, 74),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_3",
      sellerId: "sel_kandy_street",
      brandName: "Kandy Streetwear",
      title: "Highland Drop-Shoulder Unisex Hoodie",
      description:
        "360 GSM brushed French terry hoodie built for Nuwara Eliya nights and urban street style. Features kangaroo pocket and double-lined hood.",
      category: "hoodies" as const,
      priceLkr: 7900,
      imageUrl: garmentSvgDataUri("hoodies", "#3F4E42"),
      colorHex: "#3F4E42",
      colorName: "Sinharaja Moss",
      fabric: "80% Cotton / 20% Recycled Poly Terry",
      sizes: standardTopSizes(48, 110, 108, 63, 72),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_4",
      sellerId: "sel_colombo_loom",
      brandName: "Colombo Loom",
      title: "Terracotta Essential Boxy Tee",
      description:
        "Garment-dyed unisex tee in warm island terracotta. Pre-shrunk and enzyme-washed for an effortless broken-in feel.",
      category: "t-shirts" as const,
      priceLkr: 3200,
      imageUrl: garmentSvgDataUri("t-shirts", "#B85334"),
      colorHex: "#B85334",
      colorName: "Island Terracotta",
      fabric: "100% Enzyme-Washed Cotton",
      sizes: standardTopSizes(46, 104, 102, 22, 70),
      featured: true,
      createdAt: now,
    },
    {
      id: "prd_5",
      sellerId: "sel_kandy_street",
      brandName: "Kandy Streetwear",
      title: "Monsoon Utility Zip Overshirt Jacket",
      description:
        "Water-repellent twill unisex jacket with matte metal zipper and angled welt pockets. Layers cleanly over tees or shirts.",
      category: "jackets" as const,
      priceLkr: 9500,
      imageUrl: garmentSvgDataUri("jackets", "#1C2536"),
      colorHex: "#1C2536",
      colorName: "Midnight Indigo",
      fabric: "Cotton-Nylon Weatherproof Twill",
      sizes: standardTopSizes(47.5, 110, 108, 63, 71),
      featured: false,
      createdAt: now,
    },
    {
      id: "prd_6",
      sellerId: "sel_galle_linen",
      brandName: "Galle Linen Co.",
      title: "Handloom Heritage Unisex Kurta Tunic",
      description:
        "Minimalist Sri Lankan handloom kurta tunic with mandarin collar and clean placket. Designed for festive occasions and effortless daily wear.",
      category: "kurta-tunics" as const,
      priceLkr: 6400,
      imageUrl: garmentSvgDataUri("kurta-tunics", "#7C3F2C"),
      colorHex: "#7C3F2C",
      colorName: "Cinnamon Bark",
      fabric: "100% Sri Lankan Handloom Cotton",
      sizes: standardTopSizes(46, 106, 108, 62, 92),
      featured: false,
      createdAt: now,
    },
    {
      id: "prd_7",
      sellerId: "sel_galle_linen",
      brandName: "Galle Linen Co.",
      title: "Relaxed Tapered Linen-Cotton Trousers",
      description:
        "Tailored unisex trousers with subtle front pleats and breathable linen-cotton blend. Clean drape from waist to ankle.",
      category: "trousers" as const,
      priceLkr: 6200,
      imageUrl: garmentSvgDataUri("trousers", "#4A4843"),
      colorHex: "#4A4843",
      colorName: "Stone Charcoal",
      fabric: "55% Linen / 45% Cotton",
      sizes: standardTrouserSizes(),
      featured: false,
      createdAt: now,
    },
    {
      id: "prd_8",
      sellerId: "sel_colombo_loom",
      brandName: "Colombo Loom",
      title: "Cinnamon Coast Oxford Button-Down",
      description:
        "Crisp everyday unisex Oxford shirt tailored to flatter both structured and relaxed silhouettes.",
      category: "shirts" as const,
      priceLkr: 5200,
      imageUrl: garmentSvgDataUri("shirts", "#4A6B82"),
      colorHex: "#4A6B82",
      colorName: "Indian Ocean Blue",
      fabric: "100% Cotton Oxford Weave",
      sizes: standardTopSizes(45.5, 105, 102, 62, 74),
      featured: false,
      createdAt: now,
    },
  ];

  const orders = [
    {
      id: "ORD-2026-1001",
      customerId: customerUser.id,
      customerName: customerUser.name,
      customerPhone: customerUser.phone,
      shippingAddress: "42 Park Road, Colombo 05",
      district: "Colombo",
      paymentMethod: "cod" as const,
      items: [
        {
          id: "oi_1",
          productId: "prd_1",
          productTitle: "Ceylon Heavyweight Unisex Crew Tee",
          productImage: products[0].imageUrl,
          colorHex: "#1F2937",
          category: "t-shirts" as const,
          sellerId: "sel_colombo_loom",
          brandName: "Colombo Loom",
          size: "M" as const,
          quantity: 1,
          unitPriceLkr: 3450,
          lineTotalLkr: 3450,
          commissionRate: 10,
          platformCommissionLkr: 345,
          sellerPayoutLkr: 3105,
          fulfillmentStatus: "delivered" as const,
          payoutStatus: "unpaid" as const,
        },
        {
          id: "oi_2",
          productId: "prd_2",
          productTitle: "Fort Breeze Pure Linen Button Shirt",
          productImage: products[1].imageUrl,
          colorHex: "#D6C6B2",
          category: "shirts" as const,
          sellerId: "sel_galle_linen",
          brandName: "Galle Linen Co.",
          size: "M" as const,
          quantity: 1,
          unitPriceLkr: 5800,
          lineTotalLkr: 5800,
          commissionRate: 10,
          platformCommissionLkr: 580,
          sellerPayoutLkr: 5220,
          fulfillmentStatus: "shipped" as const,
          payoutStatus: "unpaid" as const,
        },
      ],
      subtotalLkr: 9250,
      deliveryFeeLkr: 350,
      totalLkr: 9600,
      totalCommissionLkr: 925,
      createdAt: now,
    },
  ];

  return {
    settings: {
      platformName: "FitOn.lk",
      defaultCommissionRate: 10,
      deliveryFeeLkr: 350,
    },
    users: [adminUser, customerUser, seller1User, seller2User, seller3User, seller4User],
    sellers,
    products,
    orders,
  };
}

export function readDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
  const raw = fs.readFileSync(DB_PATH, "utf8");
  return JSON.parse(raw) as DatabaseSchema;
}

export function writeDb(data: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tempPath, DB_PATH);
}
