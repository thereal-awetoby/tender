import type { MetadataRoute } from 'next';

/** Lets phones install Tender to the home screen; it opens on the dashboard. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tender',
    short_name: 'Tender',
    description: 'Invoice in your currency. Get paid in any Solana token.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#0b0b0a',
    theme_color: '#0b0b0a',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
