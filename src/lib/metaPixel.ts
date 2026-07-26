/**
 * Meta (Facebook) Pixel integration.
 *
 * The pixel ID is stored in Firebase settings (Admin → الإعدادات), not in
 * .env — so each client can set/change their own pixel from the admin
 * panel without a code change or redeploy.
 */

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: unknown;
  }
}

let initializedPixelId: string | null = null;

/**
 * Injects the official Meta Pixel base script (once) and calls fbq('init', ...)
 * + an initial PageView. Safe to call multiple times / on every render —
 * it no-ops if already initialized with the same pixel ID.
 */
export function initMetaPixel(pixelId: string | undefined | null) {
  if (!pixelId) return;
  if (initializedPixelId === pixelId) return; // already initialized

  if (!window.fbq) {
    // Official Meta Pixel snippet, adapted for TS/ES modules
    (function (f: any, b: Document, e: string, v: string) {
      let n: any, t: HTMLScriptElement, s: Element;
      if (f.fbq) return;
      n = f.fbq = function (...args: any[]) {
        n.callMethod ? n.callMethod.apply(n, args) : n.queue.push(args);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      t = b.createElement(e) as HTMLScriptElement;
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode?.insertBefore(t, s);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  }

  window.fbq?.("init", pixelId);
  window.fbq?.("track", "PageView");
  initializedPixelId = pixelId;
}

/** Track a standard or custom Meta Pixel event. No-ops if the pixel isn't initialized. */
export function trackMetaEvent(eventName: string, params?: Record<string, unknown>) {
  if (!window.fbq) return;
  window.fbq("track", eventName, params);
}
