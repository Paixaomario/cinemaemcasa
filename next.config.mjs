/** @type {import('next').NextConfig} */
import { withSentryConfig } from '@sentry/nextjs';

const nextConfig = {
  // Bibliotecas modernas (usam ?? e ?.) precisam ser convertidas para rodar em navegadores antigos de TV/projetor.
  transpilePackages: [
    '@supabase/supabase-js',
    '@supabase/auth-js',
    '@supabase/postgrest-js',
    '@supabase/realtime-js',
    '@supabase/storage-js',
    '@supabase/functions-js',
    '@supabase/phoenix',
    'iceberg-js',
    '@supabase/ssr'
  ],
  env: {
    // Identifica a versão publicada: o aparelho percebe a versão nova e se atualiza sozinho.
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: 'image.tmdb.org' }
    ]
  }
};

// Monitoramento de erros (Sentry, plano gratuito). Sem
// SENTRY_ORG/SENTRY_PROJECT configurados no ambiente, o wrapper não
// falha o build — só não faz upload de source maps.
export default withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  disableLogger: true,
  sourcemaps: {
    // Evita publicar os source maps (mapeamento pro código-fonte
    // original) publicamente — eles são enviados pro Sentry (útil pra
    // depurar erros) e depois apagados do build final.
    deleteSourcemapsAfterUpload: true
  }
});
