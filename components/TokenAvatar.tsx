'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Token logo from CoinGecko, or the token's first letter when there isn't one or it fails to
 * load. A failure before the page becomes interactive is caught too, by checking the image once.
 */
export default function TokenAvatar({
  symbol,
  image,
  size = 'md',
}: {
  symbol: string;
  image: string | null;
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [image]);

  const cls = size === 'sm' ? 'avatar avatar-sm' : 'avatar';
  return (
    <span className={cls}>
      {image && !failed ? (
        <img ref={img} src={image} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        symbol.charAt(0).toUpperCase()
      )}
    </span>
  );
}
