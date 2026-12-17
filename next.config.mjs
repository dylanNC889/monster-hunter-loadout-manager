// Feature 005: `PAGES_BUILD=1` (set by scripts/build-pages.mjs, `npm run build:pages`) builds a
// static site for GitHub Pages, served under the repo name. A normal `next build` is unchanged.
const pages = process.env.PAGES_BUILD === '1';
const basePath = pages
  ? (process.env.PAGES_BASE_PATH ?? '/monster-hunter-loadout-manager').replace(/\/+$/, '')
  : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Read by lib/site/url.ts for links the app builds by hand (share links).
  env: {
    SITE_BASE_PATH: basePath,
    SITE_TRAILING_SLASH: pages ? '1' : '',
  },
  ...(pages ? { output: 'export', basePath, trailingSlash: true } : {}),
};

export default nextConfig;
