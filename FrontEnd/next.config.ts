import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import createNextIntlPlugin from 'next-intl/plugin';

const root = dirname(fileURLToPath(import.meta.url));
const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

export default withNextIntl({
  // Keep parallel development and Playwright servers from contending for .next/dev/lock.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  reactStrictMode: true,
  images: {
    qualities: [75, 86],
  },
  turbopack: {
    root,
  },
});
