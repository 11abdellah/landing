import { useState, useEffect, useRef } from "react";
import { useSettings } from "../context/SettingsContext";
import { getProduct, saveProduct } from "../data/store";
import {
  loadProduct,
  saveProductToFirebase,
  loadOrders,
  updateOrderStatusInFirebase,
  deleteOrderFromFirebase,
} from "../lib/firebase";
import { uploadImageToImgBB } from "../lib/imgbb";
import { wilayas } from "../data/algeria";
import type { Order, Product, CustomAttribute } from "../types";
type Tab = "orders" | "product" | "shipping" | "settings";

// ─── Login ────────────────────────────────────────────────────────────────────
export default function Admin() {
  const { settings, loading } = useSettings();
  const [authed, setAuthed] = useState(false);
  const [pw, setPw] = useState("");
  const [pwError, setPwError] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("admin_auth") === "1") setAuthed(true);
  }, []);

  function login() {
    if (pw === settings.password) {
      setAuthed(true);
      sessionStorage.setItem("admin_auth", "1");
    } else {
      setPwError(true);
      setTimeout(() => setPwError(false), 2000);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0F1E] flex items-center justify-center" dir="rtl">
        <p className="text-white/40 text-sm">جاري التحميل...</p>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#0A0F1E] flex items-center justify-center p-4" dir="rtl">
        <div className="bg-[#131929] rounded-2xl p-8 w-full max-w-sm border border-white/10">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-amber-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-white">لوحة التحكم</h1>
            <p className="text-white/40 text-sm mt-1">أدخل كلمة المرور للدخول</p>
          </div>
          <div className="space-y-4">
            <input
              type="password"
              className={`w-full bg-[#0A0F1E] border ${pwError ? "border-red-500" : "border-white/15"} rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-amber-400 transition-colors`}
              placeholder="كلمة المرور"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && login()}
            />
            {pwError && <p className="text-red-400 text-sm text-center">كلمة المرور غير صحيحة</p>}
            <button onClick={login} className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl transition-all">دخول</button>
          </div>
        </div>
      </div>
    );
  }

  return <Dashboard />;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function Dashboard() {
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Order["status"]>("all");

  async function refresh() {
    try {
      const data = await loadOrders();
      setOrders(data);
      setOrdersError(null);
    } catch (err) {
      console.error("Failed to load orders:", err);
      setOrdersError("تعذّر تحميل الطلبات من Firebase. تحقق من اتصالك بالإنترنت.");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleStatus(order: Order, status: Order["status"]) {
    if (!order.firestoreId) return;
    // optimistic UI update
    setOrders((prev) => prev.map((o) => (o.firestoreId === order.firestoreId ? { ...o, status } : o)));
    try {
      await updateOrderStatusInFirebase(order.firestoreId, status);
    } catch (err) {
      console.error("Failed to update order status:", err);
      alert("تعذّر تحديث حالة الطلب. حاول مجدداً.");
      refresh();
    }
  }

  async function handleDelete(order: Order) {
    if (!order.firestoreId) return;
    if (!confirm("حذف الطلب؟")) return;
    setOrders((prev) => prev.filter((o) => o.firestoreId !== order.firestoreId));
    try {
      await deleteOrderFromFirebase(order.firestoreId);
    } catch (err) {
      console.error("Failed to delete order:", err);
      alert("تعذّر حذف الطلب. حاول مجدداً.");
      refresh();
    }
  }

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);
  const counts = {
    all: orders.length,
    pending: orders.filter((o) => o.status === "pending").length,
    confirmed: orders.filter((o) => o.status === "confirmed").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
  };
  const revenue = orders.filter((o) => o.status === "confirmed").reduce((s, o) => s + o.totalPrice, 0);

  return (
    <div className="min-h-screen bg-[#0A0F1E] text-white" dir="rtl">
      <header className="bg-[#131929] border-b border-white/10 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-bold text-amber-400 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse inline-block" />
            لوحة التحكم
          </span>
          <div className="flex items-center gap-4">
            <a href="/" target="_blank" className="text-xs text-white/50 hover:text-amber-400 transition-colors">← المتجر</a>
            <button onClick={() => { sessionStorage.removeItem("admin_auth"); window.location.reload(); }} className="text-xs text-red-400 hover:text-red-300">خروج</button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="إجمالي الطلبات" value={counts.all} color="blue" />
          <StatCard label="معلقة" value={counts.pending} color="yellow" />
          <StatCard label="مؤكدة" value={counts.confirmed} color="green" />
          <StatCard label="إيرادات مؤكدة" value={`${revenue.toLocaleString()} دج`} color="amber" />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-[#131929] rounded-xl p-1 mb-6 overflow-x-auto">
          {([
            ["orders", "📦 الطلبات"],
            ["product", "🛍️ المنتج"],
            ["shipping", "🚚 أسعار التوصيل"],
            ["settings", "⚙️ الإعدادات"],
          ] as [Tab, string][]).map(([t, label]) => (
            <button key={t} onClick={() => { setTab(t); refresh(); }} className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === t ? "bg-amber-500 text-black" : "text-white/60 hover:text-white"}`}>
              {label}
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <div>
            {ordersError && (
              <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-300">
                {ordersError}
              </div>
            )}
            <div className="flex gap-2 mb-4 flex-wrap">
              {(["all", "pending", "confirmed", "cancelled"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all border ${filter === f ? "bg-amber-500 border-amber-500 text-black" : "border-white/15 text-white/60 hover:text-white"}`}>
                  {f === "all" ? `الكل (${counts.all})` : f === "pending" ? `معلقة (${counts.pending})` : f === "confirmed" ? `مؤكدة (${counts.confirmed})` : `ملغاة (${counts.cancelled})`}
                </button>
              ))}
            </div>
            {filtered.length === 0 ? (
              <div className="text-center py-20 text-white/30"><p className="text-5xl mb-4">📭</p><p>لا توجد طلبات</p></div>
            ) : (
              <div className="space-y-3">
                {filtered.map((order) => (
                  <OrderCard key={order.firestoreId || order.id} order={order}
                    onStatus={(o, s) => handleStatus(o, s)}
                    onDelete={(o) => handleDelete(o)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
        {tab === "product" && <ProductEditor />}
        {tab === "shipping" && <ShippingEditor />}
        {tab === "settings" && <SettingsEditor />}
      </div>
    </div>
  );
}

// ─── Order Card ───────────────────────────────────────────────────────────────
function OrderCard({ order, onStatus, onDelete }: {
  order: Order;
  onStatus: (order: Order, s: Order["status"]) => void;
  onDelete: (order: Order) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const statusColors = { pending: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30", confirmed: "text-green-400 bg-green-400/10 border-green-400/30", cancelled: "text-red-400 bg-red-400/10 border-red-400/30" };
  const statusLabels = { pending: "معلق", confirmed: "مؤكد", cancelled: "ملغى" };

  return (
    <div className="bg-[#131929] rounded-xl border border-white/10 overflow-hidden">
      <div className="p-4 flex items-center gap-3 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
          <div><p className="text-white/40 text-xs">رقم الطلب</p><p className="font-mono text-amber-400 font-bold text-xs">{order.id}</p></div>
          <div><p className="text-white/40 text-xs">العميل</p><p className="font-medium">{order.firstName} {order.lastName}</p></div>
          <div><p className="text-white/40 text-xs">الولاية</p><p>{order.wilaya}</p></div>
          <div><p className="text-white/40 text-xs">المجموع</p><p className="text-amber-400 font-bold">{order.totalPrice.toLocaleString()} دج</p></div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border flex-shrink-0 ${statusColors[order.status]}`}>{statusLabels[order.status]}</span>
        <svg className={`w-4 h-4 text-white/40 flex-shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </div>
      {expanded && (
        <div className="border-t border-white/10 p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <InfoRow label="الهاتف" value={<a href={`tel:${order.phone}`} className="text-amber-400">{order.phone}</a>} />
            <InfoRow label="البلدية" value={order.commune} />
            <InfoRow label="التوصيل" value={order.deliveryType === "home" ? "للمنزل 🏠" : "للمكتب 🏢"} />
            <InfoRow label="المنتج" value={order.productName} />
            <InfoRow label="الكمية" value={String(order.quantity)} />
            {order.selectedColor && <InfoRow label="اللون" value={order.selectedColor} />}
            {order.selectedSize && <InfoRow label="المقاس" value={order.selectedSize} />}
            {order.selectedCustom && Object.entries(order.selectedCustom).map(([k, v]) => v ? <InfoRow key={k} label={k} value={v} /> : null)}
            <InfoRow label="التاريخ" value={new Date(order.createdAt).toLocaleString("ar-DZ")} />
            {order.notes && <InfoRow label="ملاحظات" value={order.notes} />}
          </div>
          <div className="flex gap-2 flex-wrap pt-2 border-t border-white/10">
            {order.status !== "confirmed" && <button onClick={() => onStatus(order, "confirmed")} className="px-4 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 rounded-lg text-sm font-medium transition-all">✅ تأكيد</button>}
            {order.status !== "pending" && <button onClick={() => onStatus(order, "pending")} className="px-4 py-2 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 border border-yellow-500/30 rounded-lg text-sm font-medium transition-all">⏳ معلق</button>}
            {order.status !== "cancelled" && <button onClick={() => onStatus(order, "cancelled")} className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 rounded-lg text-sm font-medium transition-all">❌ إلغاء</button>}
            <a href={`https://wa.me/213${order.phone.slice(1)}`} target="_blank" rel="noreferrer" className="px-4 py-2 bg-[#25D366]/20 hover:bg-[#25D366]/30 text-[#25D366] border border-[#25D366]/30 rounded-lg text-sm font-medium transition-all">📱 واتساب</a>
            <button onClick={() => onDelete(order)} className="px-4 py-2 bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 border border-white/10 rounded-lg text-sm font-medium transition-all mr-auto">🗑️ حذف</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Product Editor ───────────────────────────────────────────────────────────
function ProductEditor() {
  const [product, setProduct] = useState<Product>(getProduct());
  const [productLoading, setProductLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [newColor, setNewColor] = useState("");
  const [newSize, setNewSize] = useState("");
  const [newImg, setNewImg] = useState("");
  const imgInputRef = useRef<HTMLInputElement>(null);

  // New custom attribute state
  const [newAttrName, setNewAttrName] = useState("");
  const [newAttrValue, setNewAttrValue] = useState<Record<number, string>>({});
  useEffect(() => {
    async function init() {
      try {
        const firebaseProduct = await loadProduct();
        if (firebaseProduct) {
          setProduct(firebaseProduct);
        }
      } catch (err) {
        console.error("Failed to load product:", err);
      } finally {
        setProductLoading(false);
      }
    }

    init();
  }, []);

  async function save() {
    setSaveError(null);
    // يحفظ محلياً كنسخة احتياطية سريعة
    saveProduct(product);

    try {
      // يحفظ في Firebase — هذا ما يظهر للزوار جميعاً
      await saveProductToFirebase(product);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save product to Firebase:", err);
      setSaveError("تعذّر حفظ المنتج في Firebase. التغييرات محفوظة في هذا المتصفح فقط حتى الآن. تحقق من اتصالك بالإنترنت وحاول مجدداً.");
    }
  }

  function addToArray(field: "colors" | "sizes", val: string, setter: (v: string) => void) {
    if (!val.trim()) return;
    setProduct({ ...product, [field]: [...product[field], val.trim()] });
    setter("");
  }

  function removeFromArray(field: "colors" | "sizes", idx: number) {
    setProduct({ ...product, [field]: product[field].filter((_, i) => i !== idx) });
  }

  function addImageUrl() {
    if (!newImg.trim()) return;
    setProduct({ ...product, images: [...product.images, newImg.trim()] });
    setNewImg("");
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploading(true);
    setSaveError(null);
    try {
      const urls = await Promise.all(files.map((file) => uploadImageToImgBB(file)));
      setProduct((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
    } catch (err: any) {
      console.error("Failed to upload image:", err);
      const msg = String(err?.message || "");
      setSaveError(
        msg.includes("IMGBB_API_KEY_MISSING")
          ? "لم يتم إعداد مفتاح ImgBB بعد. أضف VITE_IMGBB_API_KEY في ملف .env (راجع src/lib/imgbb.ts)."
          : "تعذّر رفع الصورة. تحقق من اتصالك بالإنترنت وحاول مجدداً."
      );
    } finally {
      setUploading(false);
    }
  }

  function removeImage(idx: number) {
    setProduct({ ...product, images: product.images.filter((_, i) => i !== idx) });
  }

  function updateImageUrl(idx: number, val: string) {
    const imgs = [...product.images];
    imgs[idx] = val;
    setProduct({ ...product, images: imgs });
  }

  // Custom attributes
  function addCustomAttr() {
    if (!newAttrName.trim()) return;
    const attr: CustomAttribute = { name: newAttrName.trim(), values: [] };
    setProduct({ ...product, customAttributes: [...(product.customAttributes ?? []), attr] });
    setNewAttrName("");
  }

  function removeCustomAttr(idx: number) {
    setProduct({ ...product, customAttributes: product.customAttributes.filter((_, i) => i !== idx) });
  }

  function addAttrValue(attrIdx: number) {
    const val = (newAttrValue[attrIdx] || "").trim();
    if (!val) return;
    const attrs = [...product.customAttributes];
    attrs[attrIdx] = { ...attrs[attrIdx], values: [...attrs[attrIdx].values, val] };
    setProduct({ ...product, customAttributes: attrs });
    setNewAttrValue({ ...newAttrValue, [attrIdx]: "" });
  }

  function removeAttrValue(attrIdx: number, valIdx: number) {
    const attrs = [...product.customAttributes];
    attrs[attrIdx] = { ...attrs[attrIdx], values: attrs[attrIdx].values.filter((_, i) => i !== valIdx) };
    setProduct({ ...product, customAttributes: attrs });
  }

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 gap-4">
        <div><label className="label">اسم المنتج</label><input className="field" value={product.name} onChange={(e) => setProduct({ ...product, name: e.target.value })} /></div>
        <div><label className="label">الشارة (مثال: الأكثر مبيعاً)</label><input className="field" value={product.badge || ""} onChange={(e) => setProduct({ ...product, badge: e.target.value })} /></div>
        <div><label className="label">السعر الأصلي (دج)</label><input className="field" type="number" value={product.price} onChange={(e) => setProduct({ ...product, price: +e.target.value })} /></div>
        <div><label className="label">السعر بعد التخفيض (دج)</label><input className="field" type="number" value={product.discountPrice} onChange={(e) => setProduct({ ...product, discountPrice: +e.target.value })} /></div>
        <div><label className="label">الوزن</label><input className="field" value={product.weight || ""} placeholder="مثال: 250g" onChange={(e) => setProduct({ ...product, weight: e.target.value })} /></div>
        <div><label className="label">الأبعاد</label><input className="field" value={product.dimensions || ""} placeholder="مثال: 30cm × 20cm" onChange={(e) => setProduct({ ...product, dimensions: e.target.value })} /></div>
        <div><label className="label">المخزون</label><input className="field" type="number" value={product.stock} onChange={(e) => setProduct({ ...product, stock: +e.target.value })} /></div>
      </div>

      <div><label className="label">الوصف</label><textarea className="field" rows={4} value={product.description} onChange={(e) => setProduct({ ...product, description: e.target.value })} /></div>

      {/* ── Images ── */}
      <div>
        <label className="label">صور المنتج</label>
        <div className="space-y-2 mb-3">
          {product.images.map((img, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-[#0A0F1E] border border-white/10">
                <img src={img} alt="" className="w-full h-full object-cover" />
              </div>
              {!img.includes("ibb.co") && (
                <input className="field flex-1 text-xs" value={img} onChange={(e) => updateImageUrl(i, e.target.value)} dir="ltr" />
              )}
              {img.includes("ibb.co") && <span className="flex-1 text-xs text-white/40 truncate">صورة مرفوعة</span>}
              <button onClick={() => removeImage(i)} className="text-red-400 hover:text-red-300 p-2 flex-shrink-0">✕</button>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          {/* Upload from device */}
          <button
            type="button"
            disabled={uploading}
            onClick={() => imgInputRef.current?.click()}
            className="flex-1 py-3 border-2 border-dashed border-white/20 hover:border-amber-400 rounded-xl text-sm text-white/50 hover:text-amber-400 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {uploading ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-amber-400 rounded-full animate-spin" /> جاري الرفع...</>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                رفع صورة من الجهاز
              </>
            )}
          </button>
          <input ref={imgInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />

          {/* Add by URL */}
          <div className="flex gap-2 flex-1">
            <input className="field flex-1" placeholder="أو أضف رابط صورة..." value={newImg} onChange={(e) => setNewImg(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addImageUrl()} dir="ltr" />
            <button onClick={addImageUrl} className="px-4 py-2 bg-amber-500/20 text-amber-400 border border-amber-400/30 rounded-lg text-sm hover:bg-amber-500/30 transition-all whitespace-nowrap">+ رابط</button>
          </div>
        </div>
      </div>

      {/* ── Colors ── */}
      <div>
        <label className="label">الألوان</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {product.colors.map((c, i) => (
            <span key={i} className="flex items-center gap-1 bg-[#0A0F1E] border border-white/15 rounded-lg px-3 py-1.5 text-sm">
              {c}<button onClick={() => removeFromArray("colors", i)} className="text-red-400 hover:text-red-300 mr-1">✕</button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="field flex-1" placeholder="اسم اللون..." value={newColor} onChange={(e) => setNewColor(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addToArray("colors", newColor, setNewColor)} />
          <button onClick={() => addToArray("colors", newColor, setNewColor)} className="px-4 py-2 bg-amber-500/20 text-amber-400 border border-amber-400/30 rounded-lg text-sm hover:bg-amber-500/30 transition-all">+ إضافة</button>
        </div>
      </div>

      {/* ── Sizes ── */}
      <div>
        <label className="label">المقاسات</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {product.sizes.map((s, i) => (
            <span key={i} className="flex items-center gap-1 bg-[#0A0F1E] border border-white/15 rounded-lg px-3 py-1.5 text-sm">
              {s}<button onClick={() => removeFromArray("sizes", i)} className="text-red-400 hover:text-red-300 mr-1">✕</button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="field flex-1" placeholder="مثال: S, M, L أو 40, 41..." value={newSize} onChange={(e) => setNewSize(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addToArray("sizes", newSize, setNewSize)} />
          <button onClick={() => addToArray("sizes", newSize, setNewSize)} className="px-4 py-2 bg-amber-500/20 text-amber-400 border border-amber-400/30 rounded-lg text-sm hover:bg-amber-500/30 transition-all">+ إضافة</button>
        </div>
      </div>

      {/* ── Custom Attributes ── */}
      <div>
        <label className="label">تخصيصات أخرى (بوانتير، سعة، لون خلفية...)</label>
        <div className="space-y-4 mb-4">
          {(product.customAttributes ?? []).map((attr, attrIdx) => (
            <div key={attrIdx} className="bg-[#0A0F1E] rounded-xl p-4 border border-white/10">
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-amber-400">{attr.name}</span>
                <button onClick={() => removeCustomAttr(attrIdx)} className="text-red-400 hover:text-red-300 text-sm">حذف الخاصية</button>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                {attr.values.map((v, vi) => (
                  <span key={vi} className="flex items-center gap-1 bg-[#131929] border border-white/15 rounded-lg px-3 py-1.5 text-sm">
                    {v}<button onClick={() => removeAttrValue(attrIdx, vi)} className="text-red-400 hover:text-red-300 mr-1">✕</button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="field flex-1 text-sm"
                  placeholder={`أضف قيمة لـ "${attr.name}"...`}
                  value={newAttrValue[attrIdx] || ""}
                  onChange={(e) => setNewAttrValue({ ...newAttrValue, [attrIdx]: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && addAttrValue(attrIdx)}
                />
                <button onClick={() => addAttrValue(attrIdx)} className="px-4 py-2 bg-amber-500/20 text-amber-400 border border-amber-400/30 rounded-lg text-sm hover:bg-amber-500/30 transition-all">+ إضافة</button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="field flex-1" placeholder="اسم التخصيص (مثال: البوانتير، الطراز...)" value={newAttrName} onChange={(e) => setNewAttrName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustomAttr()} />
          <button onClick={addCustomAttr} className="px-4 py-2 bg-blue-500/20 text-blue-400 border border-blue-400/30 rounded-lg text-sm hover:bg-blue-500/30 transition-all whitespace-nowrap">+ تخصيص جديد</button>
        </div>
      </div>

      {productLoading && (
        <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white/40 flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-white/20 border-t-amber-400 rounded-full animate-spin" />
          جاري تحميل بيانات المنتج الحالية...
        </div>
      )}
      {saveError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-300">
          {saveError}
        </div>
      )}
      <button onClick={save} disabled={uploading || productLoading} className={`px-8 py-3 rounded-xl font-bold transition-all disabled:opacity-50 ${saved ? "bg-green-500 text-white" : "bg-amber-500 hover:bg-amber-400 text-black"}`}>
        {saved ? "✅ تم الحفظ!" : "💾 حفظ المنتج"}
      </button>
    </div>
  );
}

// ─── Shipping Editor ──────────────────────────────────────────────────────────
function ShippingEditor() {
  const { settings, setSettings, save: saveContext, saveError } = useSettings();
  const [saved, setSaved] = useState(false);
  const [search, setSearch] = useState("");

  function updatePrice(code: string, type: "home" | "office", val: number) {
    setSettings((prev) => ({
      ...prev,
      shippingPrices: {
        ...prev.shippingPrices,
        [code]: { ...prev.shippingPrices[code], [type]: val },
      },
    }));
  }

  function setAllHome(val: number) {
    setSettings((prev) => {
      const prices = { ...prev.shippingPrices };
      for (const w of wilayas) prices[w.code] = { ...prices[w.code], home: val };
      return { ...prev, shippingPrices: prices };
    });
  }

  function setAllOffice(val: number) {
    setSettings((prev) => {
      const prices = { ...prev.shippingPrices };
      for (const w of wilayas) prices[w.code] = { ...prices[w.code], office: val };
      return { ...prev, shippingPrices: prices };
    });
  }

  async function save() {
    try {
      await saveContext();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // saveError from context already surfaces the message
    }
  }

  const filtered = wilayas.filter((w) => w.name.includes(search) || w.code.includes(search));

  return (
    <div className="space-y-5">
      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-sm text-amber-300">
        <p className="font-bold mb-1">💡 تعيين سعر موحد لجميع الولايات</p>
        <div className="flex gap-3 mt-2">
          <div className="flex items-center gap-2">
            <span className="text-white/60">المنزل:</span>
            <input type="number" className="w-24 bg-[#0A0F1E] border border-white/15 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-amber-400" placeholder="700" onChange={(e) => e.target.value && setAllHome(+e.target.value)} />
            <button onClick={() => { const v = parseInt((document.querySelector('[placeholder="700"]') as HTMLInputElement)?.value || "0"); if (v) setAllHome(v); }} className="text-xs bg-amber-500/20 text-amber-400 px-3 py-1.5 rounded-lg border border-amber-400/30 hover:bg-amber-500/30 transition-all">تطبيق</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-white/60">المكتب:</span>
            <input type="number" className="w-24 bg-[#0A0F1E] border border-white/15 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-amber-400" placeholder="600" onChange={(e) => e.target.value && setAllOffice(+e.target.value)} />
          </div>
        </div>
      </div>

      <div>
        <input className="field mb-4" placeholder="🔍 ابحث عن ولاية..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="bg-[#131929] rounded-xl overflow-hidden border border-white/10">
          <div className="grid grid-cols-4 gap-0 bg-[#0A0F1E] px-4 py-2 text-xs text-white/40 font-medium sticky top-0">
            <span>الولاية</span><span className="text-center">ك</span><span className="text-center">للمنزل (دج)</span><span className="text-center">للمكتب (دج)</span>
          </div>
          <div className="max-h-[500px] overflow-y-auto divide-y divide-white/5">
            {filtered.map((w) => {
              const p = settings.shippingPrices[w.code] ?? { home: 700, office: 600 };
              return (
                <div key={w.code} className="grid grid-cols-4 gap-0 items-center px-4 py-2 hover:bg-white/5 transition-colors">
                  <span className="text-sm font-medium">{w.name}</span>
                  <span className="text-center text-xs text-white/40">{w.code}</span>
                  <div className="flex justify-center">
                    <input
                      type="number"
                      className="w-20 bg-[#0A0F1E] border border-white/10 rounded-lg px-2 py-1 text-sm text-white text-center focus:outline-none focus:border-amber-400 transition-colors"
                      value={p.home}
                      onChange={(e) => updatePrice(w.code, "home", +e.target.value)}
                    />
                  </div>
                  <div className="flex justify-center">
                    <input
                      type="number"
                      className="w-20 bg-[#0A0F1E] border border-white/10 rounded-lg px-2 py-1 text-sm text-white text-center focus:outline-none focus:border-amber-400 transition-colors"
                      value={p.office}
                      onChange={(e) => updatePrice(w.code, "office", +e.target.value)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {saveError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-300">
          {saveError}
        </div>
      )}
      <button onClick={save} className={`px-8 py-3 rounded-xl font-bold transition-all ${saved ? "bg-green-500 text-white" : "bg-amber-500 hover:bg-amber-400 text-black"}`}>
        {saved ? "✅ تم الحفظ!" : "💾 حفظ أسعار التوصيل"}
      </button>
    </div>
  );
}

// ─── Settings Editor ──────────────────────────────────────────────────────────
function SettingsEditor() {
  const { settings, setSettings, save, saveError } = useSettings();
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    try {
      await save();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // saveError from context already surfaces the message below
    }
  }

  return (
    <div className="space-y-5 max-w-xl">
      <div>
        <label className="label">اسم المتجر</label>
        <input
          className="field"
          value={settings.storeName}
          onChange={(e) =>
            setSettings({
              ...settings,
              storeName: e.target.value,
            })
          }
        />
      </div>

      <div>
        <label className="label">رقم هاتف المتجر</label>
        <input
          className="field"
          value={settings.storePhone}
          onChange={(e) =>
            setSettings({
              ...settings,
              storePhone: e.target.value,
            })
          }
        />
      </div>

      <div>
        <label className="label">كلمة مرور لوحة التحكم</label>
        <input
          className="field"
          type="password"
          value={settings.password}
          onChange={(e) =>
            setSettings({
              ...settings,
              password: e.target.value,
            })
          }
        />
      </div>

      <div>
        <label className="label">معرّف Meta Pixel (Facebook Pixel ID)</label>
        <input
          className="field"
          placeholder="مثال: 1234567890123456"
          value={settings.metaPixelId || ""}
          onChange={(e) =>
            setSettings({
              ...settings,
              metaPixelId: e.target.value.trim(),
            })
          }
          dir="ltr"
        />
        <div className="mt-3 bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 text-sm text-blue-300 space-y-2">
          <p className="font-bold">📊 كيفية الحصول على معرّف Pixel:</p>
          <ol className="list-decimal list-inside space-y-1 text-blue-300/80">
            <li>افتح Meta Events Manager (business.facebook.com/events_manager)</li>
            <li>اختر أو أنشئ Pixel جديد</li>
            <li>انسخ الرقم الظاهر تحت اسم الـ Pixel (Pixel ID)</li>
            <li>الصقه هنا واحفظ الإعدادات</li>
          </ol>
          <p className="text-blue-300/60 mt-2">
            سيتم تفعيل الأحداث تلقائياً: PageView (زيارة الصفحة)، ViewContent (عرض المنتج)،
            InitiateCheckout (فتح نموذج الطلب)، وPurchase (إتمام الطلب).
          </p>
        </div>
      </div>

      <div>
        <label className="label">
          رابط Google Apps Script (Google Sheets)
        </label>

        <input
          className="field"
          placeholder="https://script.google.com/macros/s/..."
          value={settings.googleSheetsUrl}
          onChange={(e) =>
            setSettings({
              ...settings,
              googleSheetsUrl: e.target.value,
            })
          }
          dir="ltr"
        />

        <div className="mt-3 bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 text-sm text-blue-300 space-y-2">
          <p className="font-bold">📋 كيفية ربط Google Sheets:</p>

          <ol className="list-decimal list-inside space-y-1 text-blue-300/80">
            <li>افتح Google Sheets وأنشئ جدولاً جديداً</li>
            <li>اذهب إلى Extensions → Apps Script</li>
            <li>الصق الكود التالي واحفظه</li>
            <li>اضغط Deploy → New deployment → Web app</li>
            <li>اضبط "Who has access" على "Anyone"</li>
            <li>انسخ الرابط والصقه هنا</li>
          </ol>

          <details className="mt-2">
            <summary className="cursor-pointer text-amber-400 font-medium">
              📄 كود Apps Script (انقر للعرض)
            </summary>

            <pre
              className="mt-2 bg-[#0A0F1E] rounded-lg p-3 text-xs text-green-400 overflow-x-auto whitespace-pre-wrap"
              dir="ltr"
            >
{`function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "ID","التاريخ","الاسم","اللقب","الهاتف",
      "الولاية","البلدية","التوصيل","اللون","المقاس","تخصيص",
      "الكمية","المنتج","المجموع","الحالة"
    ]);
  }

  sheet.appendRow([
    data.id,
    data.date,
    data.firstName,
    data.lastName,
    data.phone,
    data.wilaya,
    data.commune,
    data.deliveryType,
    data.size,
    data.color,
    data.custom,
    data.quantity,
    data.product,
    data.total,
    data.status
  ]);

  return ContentService
    .createTextOutput(JSON.stringify({ result: "success" }))
    .setMimeType(ContentService.MimeType.JSON);
}`}
            </pre>
          </details>
        </div>
      </div>

      {saveError && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-300">
          {saveError}
        </div>
      )}
      <button
        onClick={handleSave}
        className={`px-8 py-3 rounded-xl font-bold transition-all ${
          saved
            ? "bg-green-500 text-white"
            : "bg-amber-500 hover:bg-amber-400 text-black"
        }`}
      >
        {saved ? "✅ تم الحفظ!" : "💾 حفظ الإعدادات"}
      </button>

      <div className="mt-8 pt-6 border-t border-white/10 text-center">
        <p className="text-white/30 text-xs">
          مبرمج من طرف{" "}
          <span className="text-amber-400/60 font-medium">
            abdoudevloper
          </span>
          {" "}— لأي استفسار تواصل معنا:{" "}
          <a
            href="https://t.me/abdoudev01"
            target="_blank"
            rel="noreferrer"
            className="text-blue-400/70 hover:text-blue-400 transition-colors font-mono"
          >
            @abdoudev01
          </a>
        </p>
      </div>
    </div>
  );
}
// ─── Helpers ──────────────────────────────────────────────────────────────────
function StatCard({ label, value, color }: { label: string; value: string | number; color: string }) {
  const colors: Record<string, string> = { blue: "text-blue-400 bg-blue-400/10", yellow: "text-yellow-400 bg-yellow-400/10", green: "text-green-400 bg-green-400/10", amber: "text-amber-400 bg-amber-400/10" };
  return (
    <div className={`${colors[color]} rounded-xl p-4 border border-white/10`}>
      <p className="text-xs text-white/50 mb-1">{label}</p>
      <p className="text-2xl font-black">{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div><p className="text-white/40 text-xs mb-0.5">{label}</p><p className="text-white text-sm font-medium">{value}</p></div>
  );
}
