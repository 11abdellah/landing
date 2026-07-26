import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import type { Order } from "../types";
import { useSettings } from "../context/SettingsContext";
import { initMetaPixel, trackMetaEvent } from "../lib/metaPixel";

export default function ThankYou() {
  const location = useLocation();
  const order = location.state?.order as Order | undefined;
  const { settings, loading: settingsLoading } = useSettings();

  useEffect(() => {
    if (settingsLoading || !order || !settings.metaPixelId) return;

    // Guard against firing twice if the user refreshes this page
    const firedKey = `fb_purchase_fired_${order.id}`;
    if (sessionStorage.getItem(firedKey)) return;

    initMetaPixel(settings.metaPixelId);
    trackMetaEvent("Purchase", {
      content_name: order.productName,
      value: order.totalPrice,
      currency: "DZD",
      num_items: order.quantity,
    });
    sessionStorage.setItem(firedKey, "1");
  }, [settingsLoading, settings.metaPixelId, order]);

  if (!order) {
    return (
      <div className="min-h-screen bg-[#0A0F1E] flex items-center justify-center" dir="rtl">
        <div className="text-center text-white">
          <p className="text-xl mb-4">لا يوجد طلب</p>
          <Link to="/" className="text-amber-400 underline">العودة للمتجر</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0F1E] flex items-center justify-center p-4" dir="rtl">
      <div className="max-w-md w-full text-center">
        {/* Success animation */}
        <div className="relative mb-8 flex justify-center">
          <div className="w-28 h-28 rounded-full bg-green-500/20 flex items-center justify-center animate-[ping_1s_ease-in-out_1]">
            <div className="w-20 h-20 rounded-full bg-green-500/30 flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/40">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <h1 className="text-3xl font-extrabold text-white mb-2">شكراً لك! 🎉</h1>
        <p className="text-white/60 mb-6 text-lg">تم استلام طلبك بنجاح</p>

        <div className="bg-[#131929] rounded-2xl p-6 mb-6 text-right border border-green-500/20">
          <div className="flex justify-between items-center mb-4">
            <span className="text-white/50 text-sm">رقم الطلب</span>
            <span className="text-amber-400 font-bold font-mono">{order.id}</span>
          </div>
          <div className="space-y-2 text-sm">
            <Row label="الاسم الكامل" value={`${order.firstName} ${order.lastName}`} />
            <Row label="رقم الهاتف" value={order.phone} />
            <Row label="الولاية" value={order.wilaya} />
            <Row label="البلدية" value={order.commune} />
            <Row label="التوصيل" value={order.deliveryType === "home" ? "للمنزل 🏠" : "للمكتب 🏢"} />
            {order.selectedColor && <Row label="اللون" value={order.selectedColor} />}
            {order.selectedSize && <Row label="المقاس" value={order.selectedSize} />}
            <Row label="الكمية" value={String(order.quantity)} />
            <div className="border-t border-white/10 pt-2 flex justify-between font-bold text-amber-400">
              <span>المجموع الكلي</span>
              <span>{order.totalPrice.toLocaleString()} دج</span>
            </div>
          </div>
        </div>

        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6">
          <p className="text-amber-400 font-bold mb-1">📞 سنتصل بك قريباً</p>
          <p className="text-white/60 text-sm">
            سيتصل بك أحد فريقنا خلال 24 ساعة لتأكيد طلبك وتحديد موعد التوصيل.
          </p>
          <p className="text-white/60 text-sm mt-1">
            يمكنك التواصل معنا مباشرة على:{" "}
            <a href={`tel:${settings.storePhone}`} className="text-amber-400 font-semibold">
              {settings.storePhone}
            </a>
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-white/50 hover:text-amber-400 transition-colors text-sm"
        >
          ← العودة للمتجر
        </Link>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-white/50">{label}</span>
      <span className="text-white font-medium">{value}</span>
    </div>
  );
}
