import { initializeApp } from "firebase/app";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  getDocs,
} from "firebase/firestore";

import type { Product, Order, AdminSettings } from "../types";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  // Fails loudly instead of silently connecting to the wrong (or no) project
  throw new Error(
    "إعدادات Firebase ناقصة: أضف VITE_FIREBASE_* في ملف .env (راجع .env.example)"
  );
}

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);

/* ===========================
   Settings
=========================== */

export async function loadSettings(): Promise<Partial<AdminSettings> | null> {
  const ref = doc(db, "settings", "store");
  const snap = await getDoc(ref);

  if (!snap.exists()) return null;

  return snap.data() as Partial<AdminSettings>;
}

export async function saveSettingsToFirebase(data: AdminSettings) {
  const ref = doc(db, "settings", "store");

  await setDoc(ref, data, {
    merge: true,
  });
}

/* ===========================
   Product
   Note: product.images stores plain URLs (uploaded via ImgBB, see
   src/lib/imgbb.ts) — never base64, to keep this document small and
   reliable to sync (Firestore documents are capped at 1MB).
=========================== */

export async function loadProduct(): Promise<Product | null> {
  const ref = doc(db, "store", "product");
  const snap = await getDoc(ref);

  if (!snap.exists()) return null;

  return snap.data() as Product;
}

export async function saveProductToFirebase(product: Product) {
  const ref = doc(db, "store", "product");

  // overwrite (not merge) so removed images/colors/sizes are actually removed
  await setDoc(ref, product);
}

/* ===========================
   Orders
=========================== */

export async function saveOrderToFirebase(order: Order) {
  await addDoc(collection(db, "orders"), order);
}

export async function loadOrders(): Promise<Order[]> {
  const snapshot = await getDocs(collection(db, "orders"));

  return snapshot.docs
    .map((d) => ({
      ...(d.data() as Order),
      firestoreId: d.id,
    }))
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export async function updateOrderStatusInFirebase(
  firestoreId: string,
  status: Order["status"]
): Promise<void> {
  const ref = doc(db, "orders", firestoreId);
  await updateDoc(ref, { status });
}

export async function deleteOrderFromFirebase(firestoreId: string): Promise<void> {
  const ref = doc(db, "orders", firestoreId);
  await deleteDoc(ref);
}
