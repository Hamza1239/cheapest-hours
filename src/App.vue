<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { planRun, type Slot } from './plan'

const powerKw = ref(250)
const hours = ref(3)
const split = ref(false)

const prices = ref<Slot[]>([])
const slotHours = ref(0.25)
const status = ref<'loading' | 'ready' | 'error'>('loading')

const berlinDate = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' })

async function load() {
  status.value = 'loading'
  try {
    // Tomorrow's prices appear around 13:00, so never reuse a cached response.
    const res = await fetch(`/api/prices?bzn=DE-LU&start=${berlinDate(0)}&end=${berlinDate(1)}`, { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    const data: { unix_seconds: number[]; price: (number | null)[] } = await res.json()
    const all = data.unix_seconds
      .map((start, i) => ({ start, price: data.price[i] }))
      .filter((s): s is Slot => typeof s.price === 'number')
    slotHours.value = all.length > 1 ? (all[1].start - all[0].start) / 3600 : 1
    const now = Date.now() / 1000
    // Keep the slot running now and everything after it.
    prices.value = all.filter((s) => s.start + slotHours.value * 3600 > now)
    status.value = 'ready'
  } catch {
    status.value = 'error'
  }
}
onMounted(load)

const slotCount = computed(() => Math.max(1, Math.round(hours.value / slotHours.value)))
const plan = computed(() =>
  planRun(prices.value, powerKw.value, slotCount.value, slotHours.value, !split.value),
)
const chosen = computed(() => new Set(plan.value?.slots.map((s) => s.start)))

const fmtTime = (t: number) =>
  new Date(t * 1000).toLocaleString('en-GB', {
    timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit',
  })
const eur = (n: number) =>
  n.toLocaleString('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

const window = computed(() => {
  const s = plan.value?.slots
  if (!s?.length) return ''
  return `${fmtTime(s[0].start)} – ${fmtTime(s[s.length - 1].start + slotHours.value * 3600)}`
})

// Chart geometry
const W = 720
const H = 220
const PAD = 28
const chart = computed(() => {
  const p = prices.value
  if (!p.length) return null
  const max = Math.max(...p.map((s) => s.price), 0)
  const min = Math.min(...p.map((s) => s.price), 0)
  const y = (v: number) => PAD + ((max - v) / (max - min || 1)) * (H - 2 * PAD)
  const bw = (W - 2 * PAD) / p.length
  return {
    bars: p.map((s, i) => ({
      x: PAD + i * bw,
      w: Math.max(bw - 0.5, 0.5),
      y: Math.min(y(s.price), y(0)),
      h: Math.abs(y(s.price) - y(0)) || 0.5,
      on: chosen.value.has(s.start),
      title: `${fmtTime(s.start)} · ${s.price.toFixed(1)} €/MWh`,
    })),
    labels: p
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => new Date(s.start * 1000).getUTCMinutes() === 0 && new Date(s.start * 1000).getUTCHours() % 3 === 0)
      .map(({ s, i }) => ({ x: PAD + i * bw, text: fmtTime(s.start) })),
    zeroY: y(0),
    max,
    min,
  }
})
</script>

<template>
  <main>
    <h1>Cheapest Hours</h1>
    <p class="lede">
      When should a factory machine run? Enter its power and run time, and this picks the cheapest window
      from the German day-ahead electricity prices.
    </p>

    <form @submit.prevent>
      <label>Power <span><input v-model.number="powerKw" type="number" min="1" step="10" /> kW</span></label>
      <label>Run time <span><input v-model.number="hours" type="number" min="0.25" step="0.25" /> h</span></label>
      <label class="check"><input v-model="split" type="checkbox" /> Run can be split into separate slots</label>
    </form>

    <p v-if="status === 'loading'">Loading prices…</p>
    <p v-else-if="status === 'error'" class="error">
      Couldn't load prices. <button @click="load">Retry</button>
    </p>
    <template v-else-if="plan">
      <section class="result">
        <div>
          <small>{{ split ? 'Cheapest slots' : 'Best window' }}</small>
          <strong>{{ split ? `${plan.slots.length} × ${slotHours * 60} min` : window }}</strong>
        </div>
        <div><small>Energy cost</small><strong>{{ eur(plan.cost) }}</strong></div>
        <div><small>vs. average price</small><strong class="good">−{{ eur(plan.averageCost - plan.cost) }}</strong></div>
        <div><small>vs. worst window</small><strong class="good">−{{ eur(plan.worstCost - plan.cost) }}</strong></div>
      </section>

      <svg v-if="chart" :viewBox="`0 0 ${W} ${H}`" role="img" aria-label="Day-ahead prices with the chosen slots highlighted">
        <line :x1="PAD" :x2="W - PAD" :y1="chart.zeroY" :y2="chart.zeroY" class="axis" />
        <rect v-for="b in chart.bars" :key="b.x" :x="b.x" :y="b.y" :width="b.w" :height="b.h" :class="{ on: b.on }">
          <title>{{ b.title }}</title>
        </rect>
        <text v-for="l in chart.labels" :key="l.x" :x="l.x" :y="H - 6" class="tick">{{ l.text }}</text>
        <text :x="PAD" y="16" class="tick">{{ chart.max.toFixed(0) }} €/MWh</text>
      </svg>
      <p class="note">
        {{ prices.length }} slots of {{ slotHours * 60 }} min from now. Tomorrow's prices are published around 13:00.
        Data: Energy-Charts (Fraunhofer ISE), bidding zone DE-LU.
      </p>
    </template>
    <p v-else>Run time is longer than the prices available. Try fewer hours.</p>
  </main>
</template>

<style>
:root { --fg: #1c2128; --muted: #5d6673; --bg: #f7f8fa; --card: #fff; --bar: #c9d1dc; --on: #0f8a5f; --line: #e3e7ec; }
@media (prefers-color-scheme: dark) {
  :root { --fg: #e6e9ee; --muted: #9aa4b1; --bg: #12161b; --card: #1a1f26; --bar: #3a4452; --on: #34c38f; --line: #2a313b; }
}
* { box-sizing: border-box; }
body { margin: 0; font: 15px/1.5 system-ui, sans-serif; color: var(--fg); background: var(--bg); }
main { max-width: 760px; margin: 0 auto; padding: 32px 16px; }
h1 { margin: 0 0 4px; font-size: 26px; }
.lede { color: var(--muted); margin: 0 0 20px; }
form { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: end; margin-bottom: 20px; }
label { display: grid; gap: 4px; font-size: 13px; color: var(--muted); }
label span { display: flex; align-items: center; gap: 6px; color: var(--fg); }
label.check { display: flex; align-items: center; gap: 6px; }
input[type='number'] { width: 100px; padding: 6px 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); color: var(--fg); font: inherit; }
.result { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 16px; }
.result div { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; display: grid; }
.result small { color: var(--muted); }
.result strong { font-size: 17px; }
.good { color: var(--on); }
svg { width: 100%; height: auto; background: var(--card); border: 1px solid var(--line); border-radius: 8px; }
rect { fill: var(--bar); }
rect.on { fill: var(--on); }
.axis { stroke: var(--muted); stroke-width: 0.5; }
.tick { fill: var(--muted); font-size: 10px; }
.note { color: var(--muted); font-size: 12px; }
.error { color: #c0392b; }
</style>
