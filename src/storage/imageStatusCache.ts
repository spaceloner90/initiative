/**
 * Session-scoped image load status cache.
 * - Loaded URLs render immediately without scroll-deferral or fade flicker
 *   (backed by the browser's HTTP memory/disk cache).
 * - Failed URLs (404 / blocked / offline) are skipped for the rest of the session
 *   so scrolling never spams duplicate failing network requests.
 */

const loadedUrls = new Set<string>();
const failedUrls = new Set<string>();

export function isImageLoaded(url: string): boolean {
  return Boolean(url) && loadedUrls.has(url);
}

export function isImageFailed(url: string): boolean {
  return Boolean(url) && failedUrls.has(url);
}

export function markImageLoaded(url: string): void {
  if (!url) return;
  failedUrls.delete(url);
  loadedUrls.add(url);
}

export function markImageFailed(url: string): void {
  if (!url) return;
  loadedUrls.delete(url);
  failedUrls.add(url);
}

export function resetImageStatusCache(): void {
  loadedUrls.clear();
  failedUrls.clear();
}
