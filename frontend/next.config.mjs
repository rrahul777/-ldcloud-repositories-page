/** @type {import('next').NextConfig} */
const nextConfig = {
  // Export as a standalone static frontend (output goes to ./out)
  // so it can be served directly by nginx, Caddy, or `npm run preview` without a Node backend.
  output: 'export',
  trailingSlash: true,
  devIndicators: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
