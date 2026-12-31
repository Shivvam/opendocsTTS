/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: deploy directly to Vercel OR self-serve `out/` with any static server.
  output: 'export',
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  poweredByHeader: false,
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Ensure client-only WASM/worker assets bundle cleanly without Node polyfills.
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;
