/**
 * Free image hosting via ImgBB (https://api.imgbb.com) — used instead of
 * Firebase Storage, which now requires the paid "Blaze" plan.
 *
 * Setup:
 * 1. Go to https://api.imgbb.com/ and sign up (free, no credit card).
 * 2. Click "Get API Key" and copy it.
 * 3. Create a file named `.env` in the project root (same folder as package.json)
 *    with this line:
 *      VITE_IMGBB_API_KEY=paste_your_key_here
 * 4. Restart the dev server (npm run dev) — Vite only reads .env on startup.
 * 5. For production (Vercel, etc.), add the same VITE_IMGBB_API_KEY
 *    as an Environment Variable in your hosting dashboard.
 */

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";

export async function uploadImageToImgBB(file: File): Promise<string> {
  const apiKey = import.meta.env.VITE_IMGBB_API_KEY as string | undefined;

  if (!apiKey) {
    throw new Error(
      "IMGBB_API_KEY_MISSING: أضف VITE_IMGBB_API_KEY في ملف .env، راجع src/lib/imgbb.ts للتفاصيل"
    );
  }

  const formData = new FormData();
  formData.append("image", file);

  const res = await fetch(`${IMGBB_UPLOAD_URL}?key=${apiKey}`, {
    method: "POST",
    body: formData,
  });

  const json = await res.json();

  if (!res.ok || !json?.success) {
    const msg = json?.error?.message || `HTTP ${res.status}`;
    throw new Error(`فشل رفع الصورة إلى ImgBB: ${msg}`);
  }

  // Prefer the direct image URL (not the ImgBB viewer page URL)
  return (json.data?.url as string) || (json.data?.display_url as string);
}
