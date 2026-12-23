import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/**
 * Next.js configuration:
 * - Production (`next build`): exports 100% static bundle into `./out` (`output: 'export'`).
 * - Local development (`next dev`): proxies `/api/*` requests to the backend server
 *   so `npm run dev` works seamlessly alongside `backend/` on port 5176.
 */
export default function nextConfig(phase) {
  const apiTarget = (process.env.API_TARGET || 'http://127.0.0.1:5176').replace(/\/+$/, '');

  const baseConfig = {
    trailingSlash: true,
    devIndicators: false,
    images: {
      unoptimized: true,
    },
  };

  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return {
      ...baseConfig,
      async rewrites() {
        return {
          beforeFiles: [
            {
              source: '/api/:path*',
              destination: `${apiTarget}/api/:path*`,
            },
          ],
        };
      },
    };
  }

  return {
    ...baseConfig,
    output: 'export',
  };
}
