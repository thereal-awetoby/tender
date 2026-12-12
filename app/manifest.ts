import type { MetadataRoute } from 'next';
import { BASE_PATH } from '@/lib/config';

/** Lets phones install Tender to the home screen; it opens on the dashboard. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tender',
    short_name: 'Tender',
    description: 'Invoice in your currency. Get paid in any Solana token.',
    start_url: `${BASE_PATH}/dashboard`,
    scope: `${BASE_PATH}/`,
    display: 'standalone',
    background_color: '#0b0b0a',
    theme_color: '#0b0b0a',
    icons: [
      { src: `${BASE_PATH}/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${BASE_PATH}/icon-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${BASE_PATH}/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
