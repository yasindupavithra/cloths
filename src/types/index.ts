export type Role = "customer" | "seller" | "admin";

export type FitPreference = "slim" | "regular" | "oversized";

export interface BodyMeasurements {
  heightCm: number;
  weightKg: number;
  shoulderCm: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  sleeveCm: number;
  fitPreference: FitPreference;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: Role;
  measurements?: BodyMeasurements;
  createdAt: string;
}

export type PublicUser = Omit<User, "passwordHash">;

export type SizeLabel = "XS" | "S" | "M" | "L" | "XL" | "XXL";

export interface GarmentSizeMeasurement {
  size: SizeLabel;
  shoulderCm: number;
  chestCm: number;
  waistCm: number;
  sleeveCm: number;
  lengthCm: number;
  stock: number;
}

export type ProductCategory =
  | "t-shirts"
  | "polos"
  | "shirts"
  | "hoodies"
  | "jackets"
  | "kurta-tunics"
  | "trousers"
  | "denim"
  | "shorts"
  | "gym-wear"
  | "co-ords";

export type StretchLevel = "none" | "slight" | "high";
export type GarmentCut = "slim" | "regular" | "boxy" | "oversized" | "relaxed";

export interface Product {
  id: string;
  sellerId: string;
  brandName: string;
  title: string;
  description: string;
  category: ProductCategory;
  priceLkr: number;
  imageUrl: string;
  colorHex: string;
  colorName: string;
  fabric: string;
  stretchLevel?: StretchLevel;
  garmentCut?: GarmentCut;
  shrinkagePct?: number; // e.g. 2 = 2% cotton post-wash shrinkage
  sizes: GarmentSizeMeasurement[];
  featured: boolean;
  createdAt: string;
}

export interface SellerShop {
  id: string;
  userId: string;
  brandName: string;
  slug: string;
  city: string;
  description: string;
  status: "pending" | "approved" | "suspended";
  customCommissionRate?: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  createdAt: string;
}

export type FulfillmentStatus = "pending" | "confirmed" | "shipped" | "delivered";
export type PaymentMethod = "cod" | "bank_transfer" | "payhere";

export interface OrderItem {
  id: string;
  productId: string;
  productTitle: string;
  productImage: string;
  colorHex: string;
  category: ProductCategory;
  sellerId: string;
  brandName: string;
  size: SizeLabel;
  quantity: number;
  unitPriceLkr: number;
  lineTotalLkr: number;
  commissionRate: number;
  platformCommissionLkr: number;
  sellerPayoutLkr: number;
  fulfillmentStatus: FulfillmentStatus;
  payoutStatus: "unpaid" | "paid";
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  district: string;
  paymentMethod: PaymentMethod;
  items: OrderItem[];
  subtotalLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  totalCommissionLkr: number;
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  defaultCommissionRate: number; // percentage e.g. 10 = 10%
  deliveryFeeLkr: number;
}

export interface DatabaseSchema {
  settings: PlatformSettings;
  users: User[];
  sellers: SellerShop[];
  products: Product[];
  orders: Order[];
}

export type FitStatus = "too_tight" | "snug" | "perfect" | "relaxed" | "too_loose";

export interface PartFitEvaluation {
  part: "shoulder" | "chest" | "waist" | "sleeve" | "length";
  label: string;
  userCm: number;
  garmentCm: number;
  easeCm: number;
  idealEaseCm: number;
  status: FitStatus;
  verdict: string;
  score: number; // 0-100
}

export interface SizeFitReport {
  size: SizeLabel;
  matchScore: number; // 0-100
  overallVerdict: string;
  parts: PartFitEvaluation[];
  inStock: boolean;
}

export interface ProductFitRecommendation {
  recommendedSize: SizeLabel;
  bestScore: number;
  allSizes: SizeFitReport[];
  summary: string;
}
