import tailwindcss from '@tailwindcss/vite'

// The app is a client-side dashboard (no SSR) served from the same domain as the API:
//   production:  https://leads.example.com        → Nuxt static build (nuxt generate)
//                https://leads.example.com/api/*  → Laravel (Nginx proxy)
//   development: http://localhost:3000/api/*      → proxied to the Laravel Herd site (NUXT_API_PROXY_TARGET)
// Same origin keeps Sanctum session cookies first-party and avoids CORS entirely.
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  ssr: false,
  devtools: { enabled: true },
  modules: ['@pinia/nuxt', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  components: [{ path: '~/components', pathPrefix: false }],
  vite: {
    plugins: [tailwindcss()],
  },
  runtimeConfig: {
    public: {
      // Leave empty for same-origin requests (recommended). Never put secrets in public config.
      apiBase: '',
      appName: 'Twins Lead Intelligence',
    },
  },
  nitro: {
    devProxy: {
      '/api': { target: `${process.env.NUXT_API_PROXY_TARGET || 'http://tli-api.test'}/api`, changeOrigin: true },
      '/sanctum': { target: `${process.env.NUXT_API_PROXY_TARGET || 'http://tli-api.test'}/sanctum`, changeOrigin: true },
    },
  },
  app: {
    head: {
      title: 'Twins Lead Intelligence',
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'robots', content: 'noindex, nofollow' }],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap' },
      ],
    },
  },
  typescript: {
    strict: true,
  },
  eslint: {
    config: { stylistic: false },
  },
})
