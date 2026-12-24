/** @type {import('next').NextConfig} */
const nextConfig = {
    turbopack: {},
  webpack: (config, { dev }) => {
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};


export default nextConfig;