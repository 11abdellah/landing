import type { Product, Order, AdminSettings } from "../types";
import { wilayas } from "./algeria";

const PRODUCT_KEY = "dz_store_product";
const ORDERS_KEY = "dz_store_orders";
const SETTINGS_KEY = "dz_store_settings";

// Default shipping prices per wilaya (home / office)
function buildDefaultShipping(): Record<string, { home: number; office: number }> {
  const prices: Record<string, { home: number; office: number }> = {};
  for (const w of wilayas) {
    const code = w.code;
    if (["16", "09", "35", "42"].includes(code)) {
      prices[code] = { home: 500, office: 400 };
    } else if (["31", "25", "19", "23", "05", "15"].includes(code)) {
      prices[code] = { home: 600, office: 500 };
    } else {
      prices[code] = { home: 700, office: 600 };
    }
  }
  return prices;
}

const defaultProduct: Product = {
  id: "1",
  name: "ساعة ذكية Pro X200",
  description:
    "ساعة ذكية عالية الجودة مع شاشة AMOLED فائقة الوضوح، تتبع النشاط البدني، قياس معدل ضربات القلب، مقاومة للماء IP68. بطارية تدوم 7 أيام. متوافقة مع Android و iOS. تصميم أنيق يناسب جميع الأذواق.",
  price: 8500,
  discountPrice: 5900,
  images: [
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=600&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=600&h=600&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&h=600&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1617043786394-f977fa12eddf?w=600&h=600&fit=crop&auto=format",
  ],
  sizes: [],
  colors: ["أسود", "فضي", "ذهبي", "أزرق"],
  customAttributes: [],
  weight: "45g",
  dimensions: "44mm × 38mm × 10.7mm",
  stock: 150,
  badge: "الأكثر مبيعاً",
};

const defaultSettings: AdminSettings = {
  password: "admin123",
  googleSheetsUrl: "",
  storeName: "متجر الجزائر",
  storePhone: "0555 00 00 00",
  metaPixelId: "",
  shippingPrices: buildDefaultShipping(),
};

export function getProduct(): Product {
  try {
    const raw = localStorage.getItem(PRODUCT_KEY);
    if (!raw) return defaultProduct;
    const p = JSON.parse(raw);
    // ensure customAttributes exists for old data
    if (!p.customAttributes) p.customAttributes = [];
    return p;
  } catch {
    return defaultProduct;
  }
}

export function saveProduct(product: Product): void {
  localStorage.setItem(PRODUCT_KEY, JSON.stringify(product));
}

export function getOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveOrder(order: Order): void {
  const orders = getOrders();
  orders.unshift(order);
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

export function updateOrderStatus(id: string, status: Order["status"]): void {
  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx !== -1) {
    orders[idx].status = status;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }
}

export function deleteOrder(id: string): void {
  const orders = getOrders().filter((o) => o.id !== id);
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

export function getSettings(): AdminSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    const s = JSON.parse(raw);
    // merge in case new keys were added
    return {
      ...defaultSettings,
      ...s,
      shippingPrices: { ...defaultSettings.shippingPrices, ...(s.shippingPrices || {}) },
    };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(settings: AdminSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function getShippingCost(
  settings: AdminSettings,
  wilayaCode: string,
  deliveryType: "home" | "office"
): number {
  const entry = settings.shippingPrices[wilayaCode];
  if (entry) return deliveryType === "home" ? entry.home : entry.office;
  return deliveryType === "home" ? 700 : 600;
}

export async function submitToGoogleSheets(order: Order, sheetsUrl: string): Promise<boolean> {
  if (!sheetsUrl) return false;
  try {
    await fetch(sheetsUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: order.id,
        date: order.createdAt,
        firstName: order.firstName,
        lastName: order.lastName,
        phone: order.phone,
        wilaya: order.wilaya,
        commune: order.commune,
        deliveryType: order.deliveryType === "home" ? "للمنزل" : "للمكتب",
        size: order.selectedSize || "-",
        color: order.selectedColor || "-",
        custom: order.selectedCustom ? JSON.stringify(order.selectedCustom) : "-",
        quantity: order.quantity,
        product: order.productName,
        total: order.totalPrice,
        status: "pending",
      }),
    });
    return true;
  } catch {
    return false;
  }
}
