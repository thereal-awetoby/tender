// Served under a path (https://example.com/tender) when NEXT_PUBLIC_APP_URL has one; at the root otherwise.
let basePath = '';
try {
  basePath = new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost').pathname.replace(/\/+$/, '');
} catch {
  basePath = '';
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    // Load the Solana SDKs from node_modules on the server instead of bundling them.
    serverComponentsExternalPackages: ['@solana/web3.js', '@solana/spl-token'],
  },
};

export default nextConfig;
