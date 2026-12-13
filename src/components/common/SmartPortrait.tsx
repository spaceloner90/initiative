import { useEffect, useState, type ReactNode } from 'react';
import { useResolvedImage } from '../../hooks/useResolvedImage';
import {
  isImageFailed,
  isImageLoaded,
  markImageFailed,
  markImageLoaded,
} from '../../storage/imageStatusCache';

interface SmartPortraitProps {
  imageKey: string;
  alt: string;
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
  deferLoad = false,
  className = '',
  imgClassName = 'w-full h-full object-cover object-top',
  fallback = null,
  onLoadedChange,
}: SmartPortraitProps) {
  const resolvedUrl = useResolvedImage(imageKey);
  const [loaded, setLoaded] = useState<boolean>(() =>
    resolvedUrl ? isImageLoaded(resolvedUrl) || resolvedUrl.startsWith('blob:') : false,
  );
  const [failed, setFailed] = useState<boolean>(() =>
    resolvedUrl ? isImageFailed(resolvedUrl) : false,
  );

  useEffect(() => {
    if (!resolvedUrl) {
      setLoaded(false);
      setFailed(false);
      onLoadedChange?.(false);
      return;
    }
    const alreadyLoaded = isImageLoaded(resolvedUrl) || resolvedUrl.startsWith('blob:');
    const alreadyFailed = isImageFailed(resolvedUrl);
    setLoaded(alreadyLoaded);
    setFailed(alreadyFailed);
    onLoadedChange?.(alreadyLoaded && !alreadyFailed);
  }, [resolvedUrl, onLoadedChange]);

  const shouldMountImg =
    Boolean(resolvedUrl) &&
    !failed &&
    (!deferLoad || loaded || resolvedUrl.startsWith('blob:'));

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {fallback}
      {shouldMountImg && (
        <img
          src={resolvedUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => {
            markImageLoaded(resolvedUrl);
            setLoaded(true);
            onLoadedChange?.(true);
          }}
          onError={() => {
            markImageFailed(resolvedUrl);
            setFailed(true);
            setLoaded(false);
            onLoadedChange?.(false);
          }}
          className={`absolute inset-0 transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      )}
    </div>
  );
}
