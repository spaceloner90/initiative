import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useResolvedImage } from '../../hooks/useResolvedImage';
import {
  isImageFailed,
  isImageLoaded,
  markImageFailed,
  markImageLoaded,
} from '../../storage/imageStatusCache';

const OPTIMIZABLE_HOSTS = new Set(['www.dnd5eapi.co', 'dnd5eapi.co']);

/**
 * Returns ordered candidate image URLs. For oversized uncompressed hosts like
 * dnd5eapi.co, tries a Cloudflare-backed wsrv.nl resized WebP first and falls
 * back automatically to the direct source URL if the proxy ever fails.
 */
export function buildPortraitCandidates(
  resolvedUrl: string,
  optimizeWidth?: number,
): string[] {
  if (!resolvedUrl) return [];
  if (!optimizeWidth || resolvedUrl.startsWith('blob:') || resolvedUrl.startsWith('data:')) {
    return [resolvedUrl];
  }

  try {
    const parsed = new URL(resolvedUrl);
    if (OPTIMIZABLE_HOSTS.has(parsed.hostname)) {
      const proxied = `https://wsrv.nl/?url=${encodeURIComponent(
        resolvedUrl,
      )}&w=${optimizeWidth}&output=webp&q=80`;
      return [proxied, resolvedUrl];
    }
  } catch {
    // Non-standard / relative URL — use directly
  }

  return [resolvedUrl];
}

interface SmartPortraitProps {
  imageKey: string;
  alt: string;
  /**
   * Target pixel width for optional WebP optimization on oversized hosts.
   */
  optimizeWidth?: number;
  /**
   * When true (e.g. during rapid virtualized list scrolling), uncached remote
   * images are deferred until scrolling settles so we don't fire wasted requests.
   */
  deferLoad?: boolean;
  className?: string;
  imgClassName?: string;
  fallback?: ReactNode;
  onLoadedChange?: (loaded: boolean) => void;
}

export function SmartPortrait({
  imageKey,
  alt,
  optimizeWidth,
  deferLoad = false,
  className = '',
  imgClassName = 'w-full h-full object-cover object-top',
  fallback = null,
  onLoadedChange,
}: SmartPortraitProps) {
  const resolvedUrl = useResolvedImage(imageKey);
  const candidates = useMemo(
    () => buildPortraitCandidates(resolvedUrl, optimizeWidth),
    [resolvedUrl, optimizeWidth],
  );

  const pickInitialIndex = (urls: string[]): number => {
    const loadedIdx = urls.findIndex(
      (u) => isImageLoaded(u) || u.startsWith('blob:'),
    );
    if (loadedIdx >= 0) return loadedIdx;
    return urls.findIndex((u) => !isImageFailed(u));
  };

  const [candidateIdx, setCandidateIdx] = useState<number>(() =>
    pickInitialIndex(candidates),
  );
  const activeUrl = candidateIdx >= 0 ? candidates[candidateIdx] ?? '' : '';

  const [loaded, setLoaded] = useState<boolean>(() =>
    activeUrl ? isImageLoaded(activeUrl) || activeUrl.startsWith('blob:') : false,
  );

  useEffect(() => {
    const nextIdx = pickInitialIndex(candidates);
    setCandidateIdx(nextIdx);
    const nextUrl = nextIdx >= 0 ? candidates[nextIdx] ?? '' : '';
    const alreadyLoaded = Boolean(
      nextUrl && (isImageLoaded(nextUrl) || nextUrl.startsWith('blob:')),
    );
    setLoaded(alreadyLoaded);
    onLoadedChange?.(alreadyLoaded);
  }, [candidates, onLoadedChange]);

  const shouldMountImg =
    Boolean(activeUrl) &&
    (!deferLoad || loaded || activeUrl.startsWith('blob:'));

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {fallback}
      {shouldMountImg && (
        <img
          src={activeUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => {
            markImageLoaded(activeUrl);
            setLoaded(true);
            onLoadedChange?.(true);
          }}
          onError={() => {
            markImageFailed(activeUrl);
            setLoaded(false);
            onLoadedChange?.(false);
            // Advance to the next non-failed candidate (e.g. direct URL fallback)
            const nextIdx = candidates.findIndex(
              (u, idx) => idx > candidateIdx && !isImageFailed(u),
            );
            setCandidateIdx(nextIdx);
          }}
          className={`absolute inset-0 transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      )}
    </div>
  );
}
