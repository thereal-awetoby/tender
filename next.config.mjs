/** @type {import('next').NextConfig} */
const nextConfig = {
  // solana web3.js pulls in some node builtins; keep it server-side friendly
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;
