import { useEffect, useState } from 'react';
import { resolveImageUrl } from '../storage/imageStore';

export function useResolvedImage(bgImageKey: string): string {
  const [url, setUrl] = useState<string>(() =>
    bgImageKey && !bgImageKey.startsWith('indexeddb://') ? bgImageKey : '',
  );

  useEffect(() => {
    let cancelled = false;
    if (!bgImageKey) {
      setUrl('');
      return;
    }
    if (!bgImageKey.startsWith('indexeddb://')) {
      setUrl(bgImageKey);
      return;
    }

    void resolveImageUrl(bgImageKey).then((resolved) => {
      if (!cancelled) setUrl(resolved);
    });

    return () => {
      cancelled = true;
    };
  }, [bgImageKey]);

  return url;
}
