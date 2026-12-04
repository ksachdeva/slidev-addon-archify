<script setup lang="ts">
import { ref, watch } from 'vue'
import { forwardFrameKeys, setFrameTheme, useArchifyTheme, type ArchifyTheme } from './archify'

const props = withDefaults(defineProps<{
  name: string
  title: string
  theme?: ArchifyTheme
  fill?: boolean
  stylePreset?: string
  hideBranding?: boolean
  hideThemeToggle?: boolean
  hideStyleMenu?: boolean
  hideExport?: boolean
  hideAsk?: boolean
  hideExplore?: boolean
  hideWalk?: boolean
  allowDiagramModal?: boolean
  errorHint?: string
}>(), {
  theme: 'auto', stylePreset: 'clean', hideBranding: true, hideThemeToggle: true,
  hideStyleMenu: true, hideExport: true, hideAsk: true, hideExplore: true,
  hideWalk: false, allowDiagramModal: true,
  errorHint: 'The explainer did not load. Re-generate the Archify diagrams and reload the deck.',
})

const emit = defineEmits<{ next: []; previous: [] }>()
const src = `${import.meta.env.BASE_URL}diagrams/${props.name}.explainer.html`
const frame = ref<HTMLIFrameElement | null>(null)
const resolvedTheme = useArchifyTheme(() => props.theme)
const ready = ref(false)
const error = ref(false)
watch(resolvedTheme, (theme) => setFrameTheme(frame, theme))

function prepareExplainer(event: Event) {
  const doc = (event.currentTarget as HTMLIFrameElement).contentDocument
  if (!doc?.querySelector('#board')) {
    error.value = true
    return
  }
  doc.documentElement.dataset.theme = resolvedTheme.value
  doc.documentElement.dataset.style = props.stylePreset

  const hidden: string[] = []
  if (props.hideBranding) hidden.push('.colophon')
  if (props.hideThemeToggle) hidden.push('.theme-controls')
  if (props.hideStyleMenu) hidden.push('.style-menu')
  if (props.hideExport) hidden.push('.export-menu')
  // .js .interactive in reader.css uses !important with (0,2,0) specificity.
  if (props.hideAsk) hidden.push('.js .ask-button', '.ask-button', '.js .ask-floating', '.ask-floating')
  if (props.hideExplore) hidden.push('.js .explore-button', '.explore-button')
  if (props.hideWalk) hidden.push('.js .walk-start', '.walk-start')
  if (props.hideExplore && props.hideWalk) hidden.push('.js .diagram-actions', '.diagram-actions')
  if (props.hideThemeToggle && props.hideStyleMenu && props.hideExport) hidden.push('.js .masthead .tools', '.masthead .tools')

  const style = doc.createElement('style')
  style.id = 'ndx-explainer-overrides'
  style.textContent = `
    .shell { padding-top: 1.25rem; }
    ${hidden.length ? `${hidden.join(', ')} { display: none !important; }` : ''}
    ${!props.allowDiagramModal ? '[data-diagram-link], .diagram-preview [data-node-id] { cursor: default; }' : ''}
  `
  doc.head.append(style)

  if (!props.allowDiagramModal) {
    doc.addEventListener('click', (e) => {
      const target = e.target
      if (target instanceof Element || (target && 'closest' in target)) {
        if (!(target as Element).closest('[data-diagram-link], .diagram-preview [data-node-id]')) return
        e.preventDefault()
        e.stopPropagation()
      }
    }, { capture: true })
  }

  forwardFrameKeys(doc, (direction) => direction === 'next' ? emit('next') : emit('previous'))

  ready.value = true
}
</script>

<template>
  <div class="explainer-wrap" :class="[resolvedTheme, { fill }]">
    <p v-if="error" role="alert" class="err">{{ errorHint }}</p>
    <iframe v-else ref="frame" :src="src" :title="title" :class="{ ready }" @load="prepareExplainer" />
  </div>
</template>

<style scoped>
.explainer-wrap {
  position: absolute;
  inset: 0;
  background: var(--archify-bg, #ffffff);
  color: var(--archify-text, #0f172a);
}

.explainer-wrap.dark {
  background: var(--archify-bg, #0b1220);
  color: var(--archify-text, #e2e8f0);
}

.explainer-wrap.fill {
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

.err {
  padding: 1rem;
}
</style>
