/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    // Load the Solana SDKs from node_modules on the server instead of bundling them.
    serverComponentsExternalPackages: ['@solana/web3.js', '@solana/spl-token'],
  },
};

export default nextConfig;
