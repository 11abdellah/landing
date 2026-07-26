export interface CustomAttribute {
  name: string;
  values: string[];
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  discountPrice: number;
  images: string[];
  sizes: string[];
  colors: string[];
  customAttributes: CustomAttribute[];
  weight?: string;
  dimensions?: string;
  stock: number;
  badge?: string;
}

export interface Order {
  id: string;
  firestoreId?: string;
  firstName: string;
  lastName: string;
  phone: string;
  wilaya: string;
  commune: string;
  deliveryType: "home" | "office";
  selectedSize?: string;
  selectedColor?: string;
  selectedCustom?: Record<string, string>;
  quantity: number;
  productName: string;
  totalPrice: number;
  status: "pending" | "confirmed" | "cancelled";
  createdAt: string;
  notes?: string;
}

export interface WilayaShipping {
  home: number;
  office: number;
}

export interface AdminSettings {
  password: string;
  googleSheetsUrl: string;
  storeName: string;
  storePhone: string;
  metaPixelId?: string;
  shippingPrices: Record<string, WilayaShipping>;
}
