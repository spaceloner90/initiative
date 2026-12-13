import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildPortraitCandidates,
  SmartPortrait,
} from '../src/components/common/SmartPortrait';
import {
  isImageFailed,
  isImageLoaded,
  resetImageStatusCache,
} from '../src/storage/imageStatusCache';

describe('SmartPortrait lazy loading, scroll deferral, and status cache', () => {
  beforeEach(() => {
    resetImageStatusCache();
  });

  it('defers uncached image requests while scrolling, then loads once scrolling settles', () => {
    const url = 'https://example.com/aboleth.png';
    const { rerender } = render(
      <SmartPortrait
        imageKey={url}
        alt="Aboleth"
        deferLoad={true}
        fallback={<span>AB</span>}
      />,
    );

    // Mid-scroll: image should not mount yet (zero wasted requests)
    expect(screen.queryByRole('img', { name: 'Aboleth' })).not.toBeInTheDocument();
    expect(screen.getByText('AB')).toBeInTheDocument();

    // Scroll settles: image mounts with lazy + async + no-referrer
    rerender(
      <SmartPortrait
        imageKey={url}
        alt="Aboleth"
        deferLoad={false}
        fallback={<span>AB</span>}
      />,
    );
    const img = screen.getByRole('img', { name: 'Aboleth' });
    expect(img).toHaveAttribute('src', url);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');

    // Once loaded, cached URL mounts immediately even if deferLoad is true again
    fireEvent.load(img);
    expect(isImageLoaded(url)).toBe(true);

    rerender(
      <SmartPortrait
        imageKey={url}
        alt="Aboleth"
        deferLoad={true}
        fallback={<span>AB</span>}
      />,
    );
    expect(screen.getByRole('img', { name: 'Aboleth' })).toBeInTheDocument();
  });

  it('remembers failed URLs so scrolling back never retries broken images', () => {
    const brokenUrl = 'https://example.com/missing.png';
    const { unmount } = render(
      <SmartPortrait
        imageKey={brokenUrl}
        alt="Missing Monster"
        fallback={<span>MM</span>}
      />,
    );

    const img = screen.getByRole('img', { name: 'Missing Monster' });
    fireEvent.error(img);

    expect(isImageFailed(brokenUrl)).toBe(true);
    expect(screen.queryByRole('img', { name: 'Missing Monster' })).not.toBeInTheDocument();
    unmount();

    // Remounting the same broken URL must not trigger another <img> request
    render(
      <SmartPortrait
        imageKey={brokenUrl}
        alt="Missing Monster"
        fallback={<span>MM</span>}
      />,
    );
    expect(screen.queryByRole('img', { name: 'Missing Monster' })).not.toBeInTheDocument();
    expect(screen.getByText('MM')).toBeInTheDocument();
  });

  it('optimizes dnd5eapi.co via wsrv.nl and falls back automatically to direct URL on proxy error', () => {
    const rawUrl = 'https://www.dnd5eapi.co/api/images/monsters/aboleth.png';
    const candidates = buildPortraitCandidates(rawUrl, 96);
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toContain('https://wsrv.nl/?url=');
    expect(candidates[0]).toContain('&w=96&output=webp');
    expect(candidates[1]).toBe(rawUrl);

    // Already-optimized PathfinderWiki URLs bypass the proxy
    const pfUrl = 'https://pathfinderwiki.com/w/images/thumb/8/89/Banshee.jpg/400px-Banshee.jpg.webp';
    expect(buildPortraitCandidates(pfUrl, 96)).toEqual([pfUrl]);

    render(
      <SmartPortrait
        imageKey={rawUrl}
        alt="Aboleth"
        optimizeWidth={96}
        fallback={<span>AB</span>}
      />,
    );

    const img = screen.getByRole('img', { name: 'Aboleth' });
    expect(img).toHaveAttribute('src', candidates[0]);

    // Simulate wsrv.nl failure -> seamlessly switches to direct dnd5eapi.co URL
    fireEvent.error(img);
    expect(isImageFailed(candidates[0])).toBe(true);
    expect(screen.getByRole('img', { name: 'Aboleth' })).toHaveAttribute('src', rawUrl);

    // Direct URL succeeds -> cached as loaded
    fireEvent.load(screen.getByRole('img', { name: 'Aboleth' }));
    expect(isImageLoaded(rawUrl)).toBe(true);
  });
});
