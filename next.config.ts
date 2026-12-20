import type { NextConfig } from 'next';
const isStatic = process.env.STATIC_PREVIEW === '1';
const config: NextConfig = {
  ...(isStatic ? { output: 'export' as const } : process.env.DOCKER_BUILD === '1' ? { output: 'standalone' as const } : {}),
  poweredByHeader: false,
  experimental: { cpus: 2 },
  ...(process.env.CHECK_NEXT_DIR ? {distDir:process.env.CHECK_NEXT_DIR} : {}),
  ...(isStatic ? { trailingSlash: true } : {}),
};
export default config;
