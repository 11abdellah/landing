import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { wilayas } from "../data/algeria";
import { getShippingCost } from "../data/store";
import { getProduct, submitToGoogleSheets } from "../data/store";
import type { Order } from "../types";
import { useSettings } from "../context/SettingsContext";
import { loadProduct, saveOrderToFirebase } from "../lib/firebase";
import { initMetaPixel, trackMetaEvent } from "../lib/metaPixel";

function generateId() {
  return "ORD-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
}

export default function Landing() {
  const navigate = useNavigate();
  const [product, setProduct] = useState(getProduct());
  const [productLoading, setProductLoading] = useState(true);
  const { settings, loading: settingsLoading } = useSettings();

  useEffect(() => {
    async function init() {
      try {
        const firebaseProduct = await loadProduct();
        if (firebaseProduct) {
          setProduct(firebaseProduct);
          // Selections were derived from the placeholder product on first
          // render — re-derive them now that the real product has arrived.
          setSelectedColor(firebaseProduct.colors[0] || "");
          setSelectedSize(firebaseProduct.sizes[0] || "");
          const customInit: Record<string, string> = {};
          for (const attr of firebaseProduct.customAttributes ?? []) {
            customInit[attr.name] = attr.values[0] || "";
          }
          setSelectedCustom(customInit);
        }
      } catch (err) {
        console.error("Failed to load product:", err);
      } finally {
        setProductLoading(false);
      }
    }

    init();
  }, []);

  useEffect(() => {
    if (settingsLoading || productLoading) return;
    if (!settings.metaPixelId) return;

    initMetaPixel(settings.metaPixelId);
    trackMetaEvent("ViewContent", {
      content_name: product.name,
      content_ids: [product.id],
      content_type: "product",
      value: product.discountPrice || product.price,
      currency: "DZD",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLoading, productLoading, settings.metaPixelId]);

  const [activeImg, setActiveImg] = useState(0);
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || "");
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || "");
  const [selectedCustom, setSelectedCustom] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const attr of product.customAttributes ?? []) {
      init[attr.name] = attr.values[0] || "";
    }
    return init;
  });
  const [quantity, setQuantity] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    wilaya: "",
    commune: "",
    deliveryType: "home" as "home" | "office",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const wilayaObj = wilayas.find((w) => w.name === form.wilaya);
  const shippingCost = wilayaObj ? getShippingCost(settings, wilayaObj.code, form.deliveryType) : 0;
  const productPrice = product.discountPrice || product.price;
  const total = productPrice * quantity + (form.wilaya ? shippingCost : 0);
  const discount = product.price - product.discountPrice;
  const discountPct = Math.round((discount / product.price) * 100);

  // Reset commune when wilaya changes
  useEffect(() => {
    setForm((f) => ({ ...f, commune: "" }));
  }, [form.wilaya]);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveImg((i) => (i + 1) % product.images.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [product.images.length]);

  function scrollToForm() {
    setShowForm(true);
    trackMetaEvent("InitiateCheckout", {
      content_name: product.name,
      content_ids: [product.id],
      value: total,
      currency: "DZD",
    });
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = "الاسم مطلوب";
    if (!form.lastName.trim()) e.lastName = "اللقب مطلوب";
    if (!/^(05|06|07)\d{8}$/.test(form.phone)) e.phone = "رقم الهاتف غير صحيح (مثال: 0555123456)";
    if (!form.wilaya) e.wilaya = "الولاية مطلوبة";
    if (!form.commune.trim()) e.commune = "البلدية مطلوبة";
    return e;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    const order: Order = {
      id: generateId(),
      ...form,
      selectedColor,
      selectedSize,
      selectedCustom,
      quantity,
      productName: product.name,
      totalPrice: total,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    try {
      await saveOrderToFirebase(order);
      if (settings.googleSheetsUrl) {
        await submitToGoogleSheets(order, settings.googleSheetsUrl);
      }
      navigate("/thank-you", { state: { order } });
    } catch (err) {
      console.error("Failed to save order:", err);
      setSubmitting(false);
      alert("حدث خطأ أثناء إرسال الطلب. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.");
    }
  }

  if (productLoading || settingsLoading) {
    return (
      <div className="min-h-screen bg-[#0A0F1E] flex items-center justify-center" dir="rtl">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-white/20 border-t-amber-400 rounded-full animate-spin" />
          <p className="text-white/40 text-sm">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0F1E] text-white" dir="rtl">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#0A0F1E]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="text-lg font-bold text-amber-400">{settings.storeName}</span>
          <a href={`tel:${settings.storePhone}`} className="flex items-center gap-2 text-sm text-white/80 hover:text-amber-400 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
            {settings.storePhone}
          </a>
        </div>
      </header>

      {/* Trust bar */}
      <div className="bg-amber-500 text-black text-center text-sm py-2 font-semibold">
        🚚 توصيل سريع لجميع ولايات الجزائر &nbsp;|&nbsp; 💳 الدفع عند الاستلام &nbsp;|&nbsp; ✅ ضمان الجودة
      </div>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Product Section */}
        <div className="grid lg:grid-cols-2 gap-10">
          {/* Image Gallery */}
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-[#131929] aspect-square group">
              {product.badge && (
                <span className="absolute top-4 right-4 z-10 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full animate-pulse">
                  {product.badge}
                </span>
              )}
              <img
                key={activeImg}
                src={product.images[activeImg]}
                alt={product.name}
                className="w-full h-full object-cover transition-opacity duration-500"
              />
              <button
                onClick={() => setActiveImg((i) => (i - 1 + product.images.length) % product.images.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
              <button
                onClick={() => setActiveImg((i) => (i + 1) % product.images.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/80 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              {/* Dots */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                {product.images.map((_, i) => (
                  <button key={i} onClick={() => setActiveImg(i)} className={`w-2 h-2 rounded-full transition-all ${i === activeImg ? "bg-amber-400 w-5" : "bg-white/40"}`} />
                ))}
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button key={i} onClick={() => setActiveImg(i)} className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${activeImg === i ? "border-amber-400 scale-105" : "border-white/10 hover:border-white/30"}`}>
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Product Info */}
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-3xl font-extrabold leading-tight mb-2">{product.name}</h1>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex text-amber-400 text-lg">★★★★★</div>
                <span className="text-white/50 text-sm">+500 طلب مؤكد</span>
              </div>
              <div className="flex items-end gap-3 mb-1">
                <span className="text-4xl font-black text-amber-400">{product.discountPrice.toLocaleString()} <span className="text-2xl">دج</span></span>
                {discount > 0 && <span className="text-xl text-white/40 line-through">{product.price.toLocaleString()} دج</span>}
              </div>
              {discount > 0 && (
                <span className="inline-block bg-red-500/20 text-red-400 text-sm font-bold px-3 py-1 rounded-full">
                  وفر {discountPct}% — تخفيض {discount.toLocaleString()} دج
                </span>
              )}
            </div>

            {/* Colors */}
            {product.colors.length > 0 && (
              <div>
                <p className="text-sm text-white/60 mb-2 font-medium">اللون: <span className="text-white">{selectedColor}</span></p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button key={c} onClick={() => setSelectedColor(c)} className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${selectedColor === c ? "border-amber-400 bg-amber-400/15 text-amber-400" : "border-white/20 hover:border-white/40 text-white/70"}`}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Sizes */}
            {product.sizes.length > 0 && (
              <div>
                <p className="text-sm text-white/60 mb-2 font-medium">المقاس: <span className="text-white">{selectedSize}</span></p>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button key={s} onClick={() => setSelectedSize(s)} className={`w-12 h-12 rounded-lg border text-sm font-bold transition-all ${selectedSize === s ? "border-amber-400 bg-amber-400/15 text-amber-400" : "border-white/20 hover:border-white/40 text-white/70"}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Attributes */}
            {(product.customAttributes ?? []).map((attr) => (
              <div key={attr.name}>
                <p className="text-sm text-white/60 mb-2 font-medium">{attr.name}: <span className="text-white">{selectedCustom[attr.name]}</span></p>
                <div className="flex flex-wrap gap-2">
                  {attr.values.map((v) => (
                    <button key={v} onClick={() => setSelectedCustom({ ...selectedCustom, [attr.name]: v })} className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${selectedCustom[attr.name] === v ? "border-amber-400 bg-amber-400/15 text-amber-400" : "border-white/20 hover:border-white/40 text-white/70"}`}>
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Quantity */}
            <div>
              <p className="text-sm text-white/60 mb-2 font-medium">الكمية</p>
              <div className="flex items-center gap-3">
                <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="w-10 h-10 rounded-lg border border-white/20 hover:border-amber-400 text-xl flex items-center justify-center transition-all">−</button>
                <span className="w-12 text-center text-lg font-bold">{quantity}</span>
                <button onClick={() => setQuantity((q) => q + 1)} className="w-10 h-10 rounded-lg border border-white/20 hover:border-amber-400 text-xl flex items-center justify-center transition-all">+</button>
              </div>
            </div>

            {(product.weight || product.dimensions) && (
              <div className="flex gap-4 text-sm text-white/50">
                {product.weight && <span>⚖️ الوزن: {product.weight}</span>}
                {product.dimensions && <span>📐 الأبعاد: {product.dimensions}</span>}
              </div>
            )}

            <button onClick={scrollToForm} className="w-full py-4 bg-amber-500 hover:bg-amber-400 active:scale-95 text-black font-extrabold text-lg rounded-xl transition-all duration-200 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              اطلب الآن — الدفع عند الاستلام
            </button>
            <p className="text-center text-white/40 text-xs">✅ الطلب مجاني — لا تدفع إلا عند استلام المنتج</p>
          </div>
        </div>

        {/* Description */}
        <div className="mt-12 bg-[#131929] rounded-2xl p-6">
          <h2 className="text-xl font-bold text-amber-400 mb-4 flex items-center gap-2">
            <span className="w-1 h-6 bg-amber-400 rounded inline-block"></span>
            وصف المنتج
          </h2>
          <p className="text-white/70 leading-relaxed whitespace-pre-line">{product.description}</p>
        </div>

        {/* Features */}
        <div className="mt-8 grid sm:grid-cols-3 gap-4">
          {[
            { icon: "🚚", title: "توصيل سريع", desc: "إلى جميع ولايات الجزائر في أقل وقت" },
            { icon: "💳", title: "الدفع عند الاستلام", desc: "لا تدفع إلا بعد استلام منتجك بيدك" },
            { icon: "🔄", title: "إمكانية الاسترجاع", desc: "في حال وجود أي مشكلة في المنتج" },
          ].map((f) => (
            <div key={f.title} className="bg-[#131929] rounded-xl p-5 flex items-start gap-4">
              <span className="text-3xl">{f.icon}</span>
              <div>
                <p className="font-bold text-white mb-1">{f.title}</p>
                <p className="text-white/50 text-sm">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Order Form */}
        <div ref={formRef} className="mt-12 scroll-mt-20">
          {!showForm ? (
            <div className="text-center py-8">
              <button onClick={scrollToForm} className="px-10 py-5 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xl rounded-2xl transition-all duration-200 shadow-xl shadow-amber-500/30 animate-bounce">
                🛒 سجّل طلبك الآن!
              </button>
            </div>
          ) : (
            <div className="bg-[#131929] rounded-2xl p-6 border border-amber-400/20">
              <h2 className="text-2xl font-extrabold text-center mb-2">
                <span className="text-amber-400">أكمل</span> طلبك الآن
              </h2>
              <p className="text-center text-white/50 text-sm mb-8">أدخل بياناتك وسنتصل بك لتأكيد الطلب</p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="الاسم *" error={errors.firstName}>
                    <input className={inputCls(errors.firstName)} placeholder="مثال: محمد" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                  </Field>
                  <Field label="اللقب *" error={errors.lastName}>
                    <input className={inputCls(errors.lastName)} placeholder="مثال: بن علي" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                  </Field>
                </div>

                <Field label="رقم الهاتف *" error={errors.phone}>
                  <input className={inputCls(errors.phone)} placeholder="0555 12 34 56" type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\s/g, "") })} />
                </Field>

                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="الولاية *" error={errors.wilaya}>
                    <select className={inputCls(errors.wilaya)} value={form.wilaya} onChange={(e) => setForm({ ...form, wilaya: e.target.value })}>
                      <option value="">اختر الولاية</option>
                      {wilayas.map((w) => (
                        <option key={w.code} value={w.name}>{w.code} - {w.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="البلدية *" error={errors.commune}>
                    <input className={inputCls(errors.commune)} placeholder={form.wilaya ? "اكتب اسم البلدية" : "اختر الولاية أولاً"} value={form.commune} disabled={!form.wilaya} onChange={(e) => setForm({ ...form, commune: e.target.value })} />
                  </Field>
                </div>

                <div>
                  <p className="text-sm text-white/70 font-medium mb-3">نوع التوصيل *</p>
                  <div className="grid grid-cols-2 gap-3">
                    {(["home", "office"] as const).map((type) => {
                      const cost = wilayaObj ? getShippingCost(settings, wilayaObj.code, type) : null;
                      return (
                        <button key={type} type="button" onClick={() => setForm({ ...form, deliveryType: type })} className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-right ${form.deliveryType === type ? "border-amber-400 bg-amber-400/10" : "border-white/10 hover:border-white/30"}`}>
                          <span className="text-2xl">{type === "home" ? "🏠" : "🏢"}</span>
                          <div>
                            <p className="font-bold text-sm">{type === "home" ? "للمنزل" : "للمكتب"}</p>
                            {cost !== null && <p className="text-xs text-amber-400">{cost.toLocaleString()} دج</p>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Field label="ملاحظات إضافية (اختياري)">
                  <textarea className={inputCls()} rows={2} placeholder="أي معلومات إضافية..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </Field>

                {/* Order Summary */}
                <div className="bg-[#0A0F1E] rounded-xl p-4 space-y-2 border border-white/10">
                  <h3 className="font-bold text-white/70 text-sm mb-3">ملخص الطلب</h3>
                  <div className="flex justify-between text-sm">
                    <span className="text-white/60">{product.name} × {quantity}</span>
                    <span>{(productPrice * quantity).toLocaleString()} دج</span>
                  </div>
                  {selectedColor && <div className="flex justify-between text-sm text-white/60"><span>اللون</span><span>{selectedColor}</span></div>}
                  {selectedSize && <div className="flex justify-between text-sm text-white/60"><span>المقاس</span><span>{selectedSize}</span></div>}
                  {Object.entries(selectedCustom).map(([k, v]) => v && (
                    <div key={k} className="flex justify-between text-sm text-white/60"><span>{k}</span><span>{v}</span></div>
                  ))}
                  <div className="flex justify-between text-sm">
                    <span className="text-white/60">التوصيل</span>
                    <span>{form.wilaya ? `${shippingCost.toLocaleString()} دج` : "حسب الولاية"}</span>
                  </div>
                  <div className="border-t border-white/10 pt-2 flex justify-between font-extrabold text-amber-400">
                    <span>المجموع</span>
                    <span>{total.toLocaleString()} دج</span>
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="w-full py-5 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-black font-extrabold text-lg rounded-xl transition-all duration-200 shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2">
                  {submitting ? (
                    <><div className="w-5 h-5 border-2 border-black/40 border-t-black rounded-full animate-spin" /> جاري إرسال الطلب...</>
                  ) : (
                    <>✅ تأكيد الطلب — الدفع عند الاستلام</>
                  )}
                </button>
                <p className="text-center text-white/40 text-xs">بتأكيدك للطلب فأنت توافق على سياسة التوصيل والاسترجاع</p>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* Sticky mobile CTA */}
      {!showForm && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 p-3 bg-[#0A0F1E]/95 backdrop-blur border-t border-white/10">
          <button onClick={scrollToForm} className="w-full py-4 bg-amber-500 text-black font-extrabold text-base rounded-xl flex items-center justify-center gap-2">
            🛒 اطلب الآن — {productPrice.toLocaleString()} دج
          </button>
        </div>
      )}

      <footer className="mt-16 border-t border-white/10 py-8 text-center text-white/30 text-sm">
        <p>© 2025 {settings.storeName} — جميع الحقوق محفوظة</p>
        <p className="mt-1">الدفع عند الاستلام | التوصيل لجميع ولايات الجزائر</p>
      </footer>
    </div>
  );
}

function Field({ label, error, children }: { label?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      {label && <label className="block text-sm text-white/70 font-medium mb-1.5">{label}</label>}
      {children}
      {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
    </div>
  );
}

function inputCls(error?: string) {
  return `w-full bg-[#0A0F1E] border ${error ? "border-red-500" : "border-white/15"} rounded-lg px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-amber-400 transition-colors`;
}
