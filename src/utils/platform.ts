/**
 * Cross-version Android WebView & Browser compatibility utilities.
 * Ensures graceful behavior from Android 6.0 (API 23) through Android 17.
 */

export function supportsBackdropFilter(): boolean {
  if (typeof window === 'undefined' || typeof CSS === 'undefined' || !CSS.supports) {
    return false;
  }
  return (
    CSS.supports('backdrop-filter', 'blur(2px)') ||
    CSS.supports('-webkit-backdrop-filter', 'blur(2px)')
  );
}

export function isLowMemoryOrLegacyDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) return true;
  if (/Android\s+(6|7|8|9)\b/i.test(nav.userAgent || '')) return true;
  return false;
}

export function applyDeviceCompatibilityClasses(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!supportsBackdropFilter()) {
    root.classList.add('no-backdrop-filter');
  }
  if (isLowMemoryOrLegacyDevice()) {
    root.classList.add('low-spec-device');
  }
}

declare global {
  interface Window {
    RimAzumiNative?: {
      shareText?: (title: string, text: string) => void;
      copyText?: (text: string) => void;
      requestNotificationPermission?: () => void;
      getAppVersion?: () => string;
      getAndroidApiLevel?: () => number;
    };
  }
}

/**
 * Opens native Android share sheet inside the APK, or copies safely on browsers/WebViews.
 */
export async function shareTextNatively(title: string, text: string): Promise<boolean> {
  if (typeof window !== 'undefined' && typeof window.RimAzumiNative?.shareText === 'function') {
    try {
      window.RimAzumiNative.shareText(title, text);
      return true;
    } catch {
      // fall back to clipboard
    }
  }
  return copyTextSafely(text);
}

/**
 * Safe clipboard helper that works on Android 6–9 WebViews where navigator.clipboard is missing.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof window !== 'undefined' && typeof window.RimAzumiNative?.copyText === 'function') {
    try {
      window.RimAzumiNative.copyText(text);
      return true;
    } catch {
      // fall through
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  if (typeof document === 'undefined') return false;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

/**
 * Client-side image compression before upload.
 * Converts to WebP when supported (with JPEG fallback on older Android WebViews)
 * and caps max dimension at 1440px to save bandwidth, storage, and RAM.
 */
export async function compressImageForUpload(
  file: File,
  maxDimension = 1440,
  quality = 0.82
): Promise<{ dataUrl: string; aspectRatio: number }> {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/gif') {
    const dims = await measureImage(originalDataUrl);
    return { dataUrl: originalDataUrl, aspectRatio: dims.aspectRatio };
  }

  try {
    const img = await loadImage(originalDataUrl);
    const w = img.naturalWidth || 1;
    const h = img.naturalHeight || 1;
    const aspectRatio = Math.max(0.6, Math.min(1.75, h / w));

    const scale = Math.min(1, maxDimension / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl: originalDataUrl, aspectRatio };
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Try WebP first; verify the WebView actually encoded image/webp (Android 6 sometimes returns PNG)
    let encoded = canvas.toDataURL('image/webp', quality);
    if (!encoded.startsWith('data:image/webp;base64,')) {
      encoded = canvas.toDataURL('image/jpeg', quality);
    }

    if (encoded.length < originalDataUrl.length || file.size > 1_200_000) {
      return { dataUrl: encoded, aspectRatio };
    }
    return { dataUrl: originalDataUrl, aspectRatio };
  } catch {
    return { dataUrl: originalDataUrl, aspectRatio: 1.2 };
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function measureImage(src: string): Promise<{ width: number; height: number; aspectRatio: number }> {
  try {
    const img = await loadImage(src);
    const w = img.naturalWidth || 1;
    const h = img.naturalHeight || 1;
    return { width: w, height: h, aspectRatio: Math.max(0.6, Math.min(1.75, h / w)) };
  } catch {
    return { width: 1, height: 1, aspectRatio: 1.2 };
  }
}
