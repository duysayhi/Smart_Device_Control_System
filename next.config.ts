import type { NextConfig } from "next";

const desktopBuild = process.env.PHONE_COMMANDER_DESKTOP_BUILD === '1';
// Vercel's launcher loads Next's Node bootstrap and its dynamic dependencies
// before the two public Route Handlers can begin serving requests.
const hostedRouteRuntime = [
  './node_modules/next/dist/**/*.{js,cjs,mjs,json,wasm,ttf}',
  './node_modules/@next/env/**/*',
  './node_modules/@swc/helpers/**/*',
  './node_modules/styled-jsx/**/*',
];
// Keep the external PostgreSQL driver's runtime files in the API bundle.
const hostedPostgresRuntime = [
  './node_modules/{pg,pg-*,pgpass,postgres-*,split2,xtend}/**/*',
];

const nextConfig: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingExcludes: { '/*': ['./tests/**/*', './coverage/**/*', './data/**/*', './dist/**/*', './.env*', './.git/**/*', './.local-drivers/**/*', './android/teach-observer/build/**/*'] },
  ...(process.env.VERCEL === '1' ? {
    outputFileTracingIncludes: {
      '/api/remote-access': [...hostedRouteRuntime, ...hostedPostgresRuntime],
      // Glob, not the literal "[...path]" (square brackets would be read as a character class).
      '/api/agent-gateway/**': [...hostedRouteRuntime, ...hostedPostgresRuntime],
      '/api/auth': [...hostedRouteRuntime, ...hostedPostgresRuntime, './node_modules/@electric-sql/pglite/dist/**/*', './db/app/001_workspace_schema.sql'],
      '/api/workspace': [...hostedRouteRuntime, ...hostedPostgresRuntime, './node_modules/@electric-sql/pglite/dist/**/*', './db/app/001_workspace_schema.sql'],
      '/remote/app-icon': hostedRouteRuntime,
    },
  } : {}),
  ...(desktopBuild ? { output: 'standalone' } : {}),
  // PHONE_COMMANDER_DIST_DIR: a separate build folder for the local production Agent server,
  // e.g. when .next holds files the current user cannot delete.
  distDir: process.env.PHONE_COMMANDER_DIST_DIR || (desktopBuild ? '.next-desktop' : process.env.TEACH_ISOLATED_BUILD === '1' ? '.next-teach-acceptance' :
    (process.env.NODE_ENV === 'development' && process.env.REMOTE_DEV_DATABASE === '1' ? '.next-remote-demo' : '.next')),
  experimental: {
    agentFeedback: true,
    turbopackFileSystemCacheForDev: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
