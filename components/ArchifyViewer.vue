<script setup lang="ts">
import { ref, watch } from 'vue'
import { forwardFrameKeys, setFrameTheme, useArchifyTheme, type ArchifyTheme } from './archify'

const props = withDefaults(defineProps<{
  name: string
  title: string
  allowDrilldown?: boolean
  theme?: ArchifyTheme
  fill?: boolean
  preset?: string
  errorHint?: string
}>(), { theme: 'auto', errorHint: 'The diagram did not load. Re-generate the Archify diagrams and reload the deck.' })
const emit = defineEmits<{ next: []; previous: [] }>()
const resolvedTheme = useArchifyTheme(() => props.theme)
const src = `${import.meta.env.BASE_URL}diagrams/${props.name}.html?present=1`
const frame = ref<HTMLIFrameElement | null>(null)
const ready = ref(false)
const error = ref(false)
let initialPreset: string | undefined

watch(resolvedTheme, (theme) => setFrameTheme(frame, theme))
watch(() => props.preset, (preset) => {
  const doc = frame.value?.contentDocument
  if (doc) applyPreset(doc, preset ?? initialPreset)
})

function applyPreset(doc: Document, preset: string | undefined) {
  const runtime = (doc.defaultView as (Window & { Archify?: { preset?: { apply: (preset: string) => boolean } } }) | null)?.Archify
  if (preset && runtime?.preset?.apply(preset)) return
  const elements = [doc.documentElement, ...doc.querySelectorAll<SVGElement>('.diagram-container > svg')]
  for (const element of elements) {
    if (preset) element.dataset.preset = preset
    else delete element.dataset.preset
  }
}

function prepareViewer(event: Event) {
  const doc = (event.currentTarget as HTMLIFrameElement).contentDocument
  const isStandard = Boolean(doc?.querySelector('.diagram-container > svg'))
  const isDelta = Boolean(doc?.querySelector('main.proof-page section.canvas[data-view="delta"] > svg'))
  if (!doc || (!isStandard && !isDelta)) {
    error.value = true
    return
  }
  doc.documentElement.dataset.theme = resolvedTheme.value
  initialPreset = doc.documentElement.dataset.preset
  if (props.preset) applyPreset(doc, props.preset)
  if (props.allowDrilldown && isStandard) {
    doc.documentElement.dataset.present = 'true'
  }
  // The Viewer's embed mode hides chrome but also disables hover previews.
  const style = doc.createElement('style')
  const hideNavChrome = props.allowDrilldown
    ? '.toolbar, .cards, .overview-map, .page-feedback'
    : '.toolbar, .cards, .diagram-nav, .overview-map, .focus-chip, .route-probe, .semantic-lens, .diagram-guide, .node-finder, .node-outline, .page-feedback'
  style.textContent = isDelta
    ? `
      body { padding: 0; overflow: hidden; }
      main.proof-page {
        box-sizing: border-box;
        max-width: none;
        height: 100dvh;
        padding: 0.75rem 1.25rem;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .proof-head { padding: 0; gap: 0.75rem; align-items: center; }
      .proof-head h1 { font-size: 1.35rem; margin: 0; }
      .proof-head h1 br { display: none; }
      .proof-head .eyebrow, .proof-head .subtitle { margin: 0; font-size: 0.78rem; }
      .proof-tools { padding: 0; }
      .proof-tools .utility, .page-feedback, footer { display: none !important; }
      .review-strip { margin: 0; padding: 0.35rem 0.65rem; }
      section.canvas { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
      section.canvas[hidden] { display: none !important; }
      section.canvas > svg { width: 100%; height: 100%; max-height: 100%; }
      section.canvas > iframe.snapshot-frame { width: 100%; height: 100%; border: 0; }
      main.proof-page > :not(.proof-head):not(.proof-tools):not(.review-strip):not(section.canvas) { display: none !important; }
    `
    : `
      html[data-present="true"] body { padding: 0; }
      html[data-present="true"] .container { height: 100dvh; gap: 0; }
      html[data-present="true"] .header { padding: 1rem 1.25rem 0.5rem; }
      html[data-present="true"] .header-row { margin: 0; }
      .header-row::after,
      .header > :not(.header-row),
      .header-row > :not(h1) { display: none !important; }
      html[data-present="true"] .diagram-container { padding: 0; border-radius: 0; }
      ${hideNavChrome} { display: none !important; }
    `
  doc.head.append(style)
  forwardFrameKeys(doc, (direction) => direction === 'next' ? emit('next') : emit('previous'))
  ready.value = true
}
</script>

<template>
  <div class="viewer" :class="{ fill }" :data-theme="resolvedTheme">
    <p v-if="error" role="alert">{{ errorHint }}</p>
    <iframe v-else ref="frame" :src="src" :title="title" :class="{ ready }" @load="prepareViewer" />
  </div>
</template>

<style scoped>
.viewer {
  position: absolute;
  inset: 0;
  background: var(--archify-bg, #f4f5f7);
  color: var(--archify-text, #111827);
}

.viewer[data-theme="dark"] {
  background: var(--archify-bg, #0b1220);
  color: var(--archify-text, #e2e8f0);
}

.viewer.fill {
  position: relative;
  inset: auto;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  visibility: hidden;
}

iframe.ready {
  visibility: visible;
}
</style>
