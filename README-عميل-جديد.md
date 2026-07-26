# كيف تبيع هذا الموقع لعميل جديد

بفضل استخدام متغيرات البيئة (`.env`)، لا تحتاج لتعديل أي سطر كود عند تسليم الموقع لعميل جديد. فقط كرر هذه الخطوات:

## 1. أنشئ مشروع Firebase جديد
- اذهب إلى https://console.firebase.google.com → **Add project**
- أنشئ **Firestore Database** (Build → Firestore Database → Create database → وضع الإنتاج أو الاختبار)
- من **Project settings** (⚙️ بجانب Project Overview) → انزل لأسفل حتى **"Your apps"** → اضغط أيقونة `</>` لإضافة تطبيق ويب
- انسخ قيم `firebaseConfig` التي تظهر لك

## 2. اضبط قواعد الأمان (Firestore Rules)
من Firestore → تبويب Rules، الصق:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```
(هذا وضع مفتوح مناسب لأن الموقع بدون نظام مصادقة حقيقي — كلمة مرور الإدارة فقط تحمي واجهة `/admin`)

## 3. أنشئ ملف `.env` جديد لهذا العميل
انسخ `.env.example` باسم `.env` واملأ:
```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_IMGBB_API_KEY=...
```
(لمفتاح ImgBB: يمكن استخدام نفس مفتاحك مع كل العملاء، أو تسجيل حساب/مفتاح ImgBB منفصل لكل عميل — أنظف لكن غير إلزامي)

## 4. ابنِ وانشر
```
npm install
npm run build
```
ثم ارفع مجلد `dist` (أو اربط المشروع مباشرة) على Vercel/Netlify وأضف نفس متغيرات `.env` في إعدادات المنصة (Environment Variables) — **وليس فقط محلياً**، وإلا سيفشل الموقع عند النشر.

## 5. أول دخول للوحة الإدارة
كلمة المرور الافتراضية هي `admin123` — اطلب من العميل الدخول لـ `/admin` وتغييرها فوراً من تبويب "الإعدادات".

## ⚠️ ملاحظة أمان مهمة
قواعد Firestore المفتوحة أعلاه تعني أن أي شخص يعرف رابط المشروع تقنياً يستطيع الكتابة مباشرة عبر واجهة برمجية (API) بدون المرور بلوحة الإدارة. هذا مقبول لمتجر بسيط بدون بيانات حساسة (لا كلمات مرور عملاء، لا بطاقات بنكية)، لكن إن أردت حماية أقوى مستقبلاً (خصوصاً بيانات الطلبات الشخصية)، يمكن إضافة Firebase Authentication حقيقي.
