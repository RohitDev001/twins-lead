<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import type { ApiError, RedesignPreviewData } from '~/types/api'

/**
 * Redesign concept for the business (public, no login): a modern, fast, mobile-first homepage
 * made from THEIR OWN words, logo, colour and contact details, captured from their site. Only
 * neutral section labels ("Our services", "Get in touch") are ours. Clearly marked as a concept.
 */
definePageMeta({ layout: false, public: true })

const route = useRoute()
const auth = useAuthStore()
const token = computed(() => String(route.params.token))
const data = ref<RedesignPreviewData | null>(null)
const state = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
const device = ref<'desktop' | 'phone'>('desktop')
const logoFailed = ref(false)

useHead(() => ({
  title: data.value ? `${data.value.business.name} — redesign concept by ${data.value.agency.name ?? 'us'}` : 'Redesign concept',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
}))

onMounted(async () => {
  try {
    const internal = auth.isSignedIn || route.query.internal === '1' ? { internal: 1 } : undefined
    data.value = await useApi().get<RedesignPreviewData>(`/public/preview/${token.value}`, internal)
    state.value = 'ready'
  }
  catch (e) {
    state.value = (e as ApiError).status === 404 ? 'missing' : 'error'
  }
})

/** Industry colours when their site gave us none (same as the original Lead Engine). */
const PALETTES: [RegExp, string][] = [
  [/dent|clinic|doctor|medical|physio|chiro|health|therap|spa/i, '#0e7490'],
  [/law|legal|account|tax|financ|insur|consult/i, '#1e3a8a'],
  [/restaurant|cafe|bakery|food|bar|pizza|catering|hotel|inn|resort/i, '#b45309'],
  [/plumb|electric|hvac|roof|contract|construct|clean|landscap|repair|auto|garage/i, '#c2410c'],
  [/salon|beauty|barber|nail|wedding|photo|florist/i, '#be185d'],
  [/real estate|realt|property|mortgage/i, '#065f46'],
]

function shade(hex: string, pct: number): string {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map(x => x + x).join('')
  const n = Number.parseInt(h, 16)
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (pct < 0 ? v : 255 - v) * pct)))
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('')}`
}

const b = computed(() => data.value?.business)
const c = computed(() => data.value?.content)
const brand = computed(() => {
  const own = c.value?.color
  if (own && /^#[0-9a-f]{3,6}$/i.test(own)) return own
  const text = `${b.value?.industry ?? ''} ${b.value?.name ?? ''}`
  return PALETTES.find(([re]) => re.test(text))?.[1] ?? '#4338ca'
})
const vars = computed(() => ({ '--b': brand.value, '--d': shade(brand.value, -0.55), '--s': shade(brand.value, 0.9) }))

const headline = computed(() => c.value?.headline || b.value?.name || '')
const sub = computed(() => c.value?.description || c.value?.paragraphs[0] || [b.value?.industry, b.value?.city ? `in ${b.value.city}` : ''].filter(Boolean).join(' '))
const about = computed(() => (c.value?.paragraphs ?? []).find(p => p !== sub.value) ?? '')
const nav = computed(() => {
  const n = (c.value?.nav ?? []).filter(x => x.length < 18).slice(0, 5)
  return n.length ? n : ['Services', 'About', 'Contact']
})
const services = computed(() => (c.value?.services ?? []).slice(0, 6))
const phone = computed(() => b.value?.phone ?? '')
const tel = computed(() => `tel:${phone.value.replace(/[^\d+]/g, '')}`)
const email = computed(() => c.value?.emails[0] ?? '')
const socials = computed(() => Object.entries(c.value?.socials ?? {}))
const darkHeader = computed(() => !!c.value?.logo_light)
const year = new Date().getFullYear()

const ICONS = [
  'M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z',
  'M20 6L9 17l-5-5',
  'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 3',
  'M12 21s-7-4.5-7-11a7 7 0 0114 0c0 6.5-7 11-7 11z',
  'M3 12l9-9 9 9M5 10v10h14V10',
  'M4 4h16v12H5.2L4 17.2z',
]
</script>

<template>
  <div
    v-if="state !== 'ready' || !data"
    class="grid min-h-screen place-items-center bg-slate-50 p-6 text-center text-slate-600"
  >
    <p v-if="state === 'loading'">
      Loading the concept…
    </p>
    <div v-else-if="state === 'missing'">
      <h1 class="text-xl font-semibold text-slate-900">
        This preview is no longer available
      </h1>
      <p class="mt-2">
        The link may have been turned off. Please ask the sender for a new one.
      </p>
    </div>
    <p v-else>
      The preview could not be loaded. Please try again in a moment.
    </p>
  </div>

  <div
    v-else
    class="stage"
    :class="device"
  >
    <!-- Concept switcher (not part of the design) -->
    <div class="switcher">
      <span>Redesign concept by <a
        :href="data.agency.website || '#'"
        target="_blank"
        rel="noopener"
      >{{ data.agency.name || 'us' }}</a> — not your live site</span>
      <span class="toggle">
        <button
          type="button"
          :class="{ on: device === 'desktop' }"
          @click="device = 'desktop'"
        >Desktop</button>
        <button
          type="button"
          :class="{ on: device === 'phone' }"
          @click="device = 'phone'"
        >Phone</button>
      </span>
      <NuxtLink
        :to="`/r/${token}${route.query.internal === '1' ? '?internal=1' : ''}`"
        class="back"
      >See the website report</NuxtLink>
    </div>

    <div
      class="site"
      :style="vars"
    >
      <div class="bar">
        <div class="c">
          <span>{{ b!.city ? `Serving ${b!.city} and surrounding areas` : (b!.address || '') }}</span>
          <span>{{ phone }}<template v-if="email"> &nbsp;·&nbsp; {{ email }}</template></span>
        </div>
      </div>

      <header :class="{ dark: darkHeader }">
        <div class="c">
          <a
            class="logo"
            href="#"
          >
            <img
              v-if="c!.logo && !logoFailed"
              :src="c!.logo"
              :alt="`${b!.name} logo`"
              @error="logoFailed = true"
            >
            <template v-else>{{ b!.name }}</template>
          </a>
          <nav>
            <a
              v-for="n in nav"
              :key="n"
              href="#"
            >{{ n }}</a>
          </nav>
          <a
            v-if="phone"
            class="btn p"
            :href="tel"
          >Call {{ phone }}</a>
          <a
            v-else
            class="btn p"
            href="#contact"
          >Get in touch</a>
        </div>
      </header>

      <section class="hero">
        <div
          class="bg"
          :style="c!.hero_image ? { backgroundImage: `linear-gradient(100deg, var(--d) 30%, color-mix(in srgb, var(--d) 80%, transparent) 55%, transparent), url('${c!.hero_image}')` } : {}"
        />
        <div class="c">
          <span
            v-if="b!.industry"
            class="chip"
          >{{ b!.industry }}{{ b!.city ? ` · ${b!.city}` : '' }}</span>
          <h1>{{ headline }}</h1>
          <p>{{ sub }}</p>
          <div class="row">
            <a
              class="btn p"
              href="#contact"
            >Get in touch</a>
            <a
              v-if="phone"
              class="btn o"
              :href="tel"
            >{{ phone }}</a>
          </div>
        </div>
      </section>

      <section v-if="services.length">
        <div class="c">
          <div class="eyebrow">
            What we do
          </div>
          <h2>Our services</h2>
          <div class="grid">
            <div
              v-for="(s, i) in services"
              :key="s"
              class="svc"
            >
              <div class="i">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                ><path :d="ICONS[i % ICONS.length]" /></svg>
              </div>
              <h3>{{ s }}</h3>
              <a href="#contact">Learn more →</a>
            </div>
          </div>
        </div>
      </section>

      <section
        v-if="about"
        class="about"
      >
        <div class="c">
          <div>
            <div class="eyebrow">
              About {{ b!.name }}
            </div>
            <h2>{{ b!.name }}</h2>
            <p>{{ about }}</p>
            <a
              class="btn p"
              href="#contact"
            >Talk to us</a>
          </div>
          <div
            class="img"
            role="img"
            :aria-label="b!.name"
            :style="c!.hero_image ? { backgroundImage: `url('${c!.hero_image}')` } : {}"
          />
        </div>
      </section>

      <section id="contact">
        <div class="c">
          <div class="cta">
            <div>
              <h2>{{ b!.name }}</h2>
              <p>{{ b!.address }}</p>
            </div>
            <div class="row">
              <a
                v-if="phone"
                class="btn p"
                :href="tel"
              >Call {{ phone }}</a>
              <a
                v-if="email"
                class="btn o"
                :href="`mailto:${email}`"
              >{{ email }}</a>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <div class="c cols">
          <div>
            <h4>{{ b!.name }}</h4>
            <p>{{ b!.address }}</p>
          </div>
          <div>
            <h4>Contact</h4>
            <p v-if="phone">
              {{ phone }}
            </p>
            <p v-if="email">
              {{ email }}
            </p>
          </div>
          <div>
            <h4>Follow</h4>
            <p
              v-for="[k, v] in socials"
              :key="k"
            >
              <a
                :href="v"
                target="_blank"
                rel="noopener"
              >{{ k[0]!.toUpperCase() + k.slice(1) }}</a>
            </p>
            <p v-if="!socials.length">
              —
            </p>
          </div>
        </div>
        <div class="copy">
          © {{ year }} {{ b!.name }}. All rights reserved.
        </div>
      </footer>

      <a
        v-if="phone"
        class="btn p callfab"
        :href="tel"
      >Call now</a>
    </div>
  </div>
</template>

<style scoped>
.stage { min-height: 100vh; background: #e2e8f0; padding-top: 52px; }
.switcher { position: fixed; inset: 0 0 auto; z-index: 50; height: 52px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 16px; background: #0f172a; color: #e2e8f0; font-size: 13px; }
.switcher a { color: #a5b4fc; font-weight: 700; }
.switcher .toggle { display: inline-flex; background: #1e293b; border-radius: 10px; padding: 3px; }
.switcher .toggle button { border: 0; background: transparent; color: #cbd5e1; padding: 6px 12px; border-radius: 8px; font-weight: 600; cursor: pointer; }
.switcher .toggle button.on { background: #fff; color: #0f172a; }
.switcher .back { white-space: nowrap; }
.stage.phone .site { max-width: 390px; margin: 24px auto; border-radius: 28px; overflow: hidden; box-shadow: 0 30px 60px -20px rgba(15, 23, 42, .45); height: calc(100vh - 100px); overflow-y: auto; }

.site { --r: 14px; margin: 0 auto; background: #fff; color: #0f172a; line-height: 1.6; font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; container-type: inline-size; }
.site a { color: inherit; }
/* The app's heading colour must not leak into the concept: headings take the colour of their section. */
.site :is(h1, h2, h3, h4) { color: inherit; }
.c { max-width: 1180px; margin: 0 auto; padding: 0 24px; }
.bar { background: var(--d); color: #fff; font-size: 13px; padding: 8px 0; }
.bar .c { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
header { position: sticky; top: 0; z-index: 10; background: rgba(255, 255, 255, .94); backdrop-filter: blur(10px); border-bottom: 1px solid #eef2f7; }
header .c { display: flex; align-items: center; justify-content: space-between; height: 76px; gap: 20px; }
header.dark { background: var(--d); border-color: transparent; }
header.dark nav a, header.dark .logo { color: #fff; }
.logo { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 20px; text-decoration: none; }
.logo img { max-height: 48px; max-width: 180px; object-fit: contain; }
nav { display: flex; gap: 26px; font-weight: 600; font-size: 15px; }
nav a { text-decoration: none; color: #334155; }
nav a:hover { color: var(--b); }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 14px 24px; border-radius: 12px; font-weight: 700; text-decoration: none; transition: .2s; border: 2px solid transparent; }
.btn.p { background: var(--b); color: #fff !important; box-shadow: 0 10px 24px -10px var(--b); }
.btn.p:hover { transform: translateY(-2px); }
.btn.o { border-color: currentColor; }
.row { display: flex; gap: 12px; flex-wrap: wrap; }
.hero { position: relative; color: #fff; background: var(--d); overflow: hidden; padding: 0; }
.hero .bg { position: absolute; inset: 0; background: radial-gradient(circle at 80% 20%, var(--b), var(--d) 60%); background-size: cover; background-position: center; }
.hero .c { position: relative; padding: 110px 24px 120px; }
.hero h1 { font-size: clamp(34px, 5.4vw, 62px); line-height: 1.05; margin: 16px 0 18px; max-width: 760px; letter-spacing: -.03em; }
.hero p { font-size: 19px; max-width: 620px; opacity: .92; margin: 0 0 30px; }
.chip { display: inline-flex; gap: 8px; align-items: center; background: rgba(255, 255, 255, .14); padding: 7px 14px; border-radius: 99px; font-size: 14px; font-weight: 600; }
section { padding: 96px 0; }
.eyebrow { color: var(--b); font-weight: 700; text-transform: uppercase; letter-spacing: .12em; font-size: 13px; }
h2 { font-size: clamp(28px, 3.6vw, 42px); letter-spacing: -.02em; margin: 8px 0 14px; line-height: 1.15; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 22px; margin-top: 40px; }
.svc { padding: 30px; border-radius: 20px; background: #fff; border: 1px solid #e8edf3; transition: .25s; }
.svc:hover { transform: translateY(-4px); box-shadow: 0 24px 40px -24px rgba(15, 23, 42, .25); border-color: var(--b); }
.svc .i { width: 52px; height: 52px; border-radius: 14px; background: var(--s); display: grid; place-items: center; margin-bottom: 18px; }
.svc .i svg { width: 26px; height: 26px; stroke: var(--b); fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.svc h3 { margin: 0 0 6px; font-size: 20px; }
.svc a { color: var(--b); font-weight: 700; text-decoration: none; font-size: 15px; }
.about { background: var(--s); }
.about .c { display: grid; grid-template-columns: 1.1fr 1fr; gap: 56px; align-items: center; }
.about .img { aspect-ratio: 4/3; border-radius: 24px; background: linear-gradient(135deg, var(--b), var(--d)); background-size: cover; background-position: center; box-shadow: 0 30px 60px -30px rgba(15, 23, 42, .45); }
.about p { font-size: 18px; color: #334155; }
.cta { background: linear-gradient(120deg, var(--b), var(--d)); color: #fff; border-radius: 28px; padding: 64px; display: flex; justify-content: space-between; align-items: center; gap: 30px; flex-wrap: wrap; }
.cta h2 { margin: 0; }
.cta p { opacity: .9; margin: 6px 0 0; }
.cta .btn.p { background: #fff; color: var(--d) !important; }
footer { background: #0b1220; color: #cbd5e1; padding: 60px 0 30px; font-size: 15px; }
footer .cols { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 40px; }
footer h4 { color: #fff; margin: 0 0 12px; }
.copy { border-top: 1px solid #1e293b; margin-top: 40px; padding-top: 20px; text-align: center; font-size: 13px; color: #64748b; }
.callfab { display: none; position: sticky; bottom: 16px; margin: 0 16px 16px; justify-content: center; z-index: 20; }

/* Phone layout: on real phones, and in the "Phone" view of the concept */
@container (max-width: 860px) {
  nav, header .btn { display: none; }
  .about .c, footer .cols { grid-template-columns: 1fr; }
  .cta { padding: 40px 28px; }
  .callfab { display: flex; }
  .hero .c { padding: 80px 24px 90px; }
  section { padding: 64px 0; }
}
@media (max-width: 640px) {
  .switcher { font-size: 11px; }
  .switcher .back { display: none; }
}
</style>
