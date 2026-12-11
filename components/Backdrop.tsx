'use client';

import { useEffect, useRef } from 'react';
import { mountBackdrop } from '@/lib/backdrop';

/** The dotted colonnade behind every page. */
export default function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    return mountBackdrop(ref.current);
  }, []);

  return (
    <>
      <canvas ref={ref} className="backdrop" aria-hidden="true" />
      <div className="backdrop-shade" aria-hidden="true" />
    </>
  );
}
