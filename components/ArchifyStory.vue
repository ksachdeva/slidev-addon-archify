<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useArchifyTheme, type ArchifyTheme } from './archify'

const props = withDefaults(defineProps<{
  name: string
  title: string
  step: number
  active: boolean
  loopByDefault?: boolean
  fullBleed?: boolean
  fill?: boolean
  hideLoop?: boolean
  theme?: ArchifyTheme
  preset?: string
  errorHint?: string
}>(), { theme: 'auto', errorHint: 'The diagram did not load. Re-generate the Archify diagrams and reload the deck.' })

interface StoryStage {
  pause(): void
  play(): void
  seek(time: number): void
  state(): { duration: number; time: number; steps: { at: number }[] }
  setTheme?(theme: 'light' | 'dark'): void
  setPreset?(preset: string): void
}

const frame = ref<HTMLIFrameElement | null>(null)
const resolvedTheme = useArchifyTheme(() => props.theme)
const ready = ref(false)
const error = ref('')
const loopStep = ref(props.loopByDefault)
const canReplay = computed(() => ready.value && props.active && props.step > 0)
const src = `${import.meta.env.BASE_URL}diagrams/${props.name}.stage.html`
let stage: StoryStage | undefined
let animationFrame: number | undefined
let replayTimer: ReturnType<typeof setTimeout> | undefined
let initialPreset: string | undefined

function stop() {
  if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
  clearTimeout(replayTimer)
  stage?.pause()
}

function showStep(animate: boolean) {
  if (!stage) return
  stop()
  const { duration, steps } = stage.state()
  if (!steps.length) return
  const index = Math.max(0, Math.min(props.step, steps.length - 1))
  const start = steps[index].at
  // Hold before the caption fades out at the end of the beat.
  const end = index === 0 ? 0 : (steps[index + 1]?.at ?? duration) - 0.65
  if (!animate || index === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    stage.seek(end)
    return
  }

  stage.seek(start)
  stage.play()
  const untilEnd = () => {
    if (!stage) return
    if (stage.state().time >= end) {
      stop()
      stage.seek(end)
      if (loopStep.value && props.active) replayTimer = setTimeout(() => showStep(true), 1000)
    }
    else {
      animationFrame = requestAnimationFrame(untilEnd)
    }
  }
  animationFrame = requestAnimationFrame(untilEnd)
}

function replayStep() {
  if (canReplay.value) showStep(true)
}

function toggleLoop(event: MouseEvent) {
  loopStep.value = !loopStep.value
  showStep(loopStep.value)
  // Slidev suppresses arrow navigation while a button has focus.
  if (event.detail > 0) (event.currentTarget as HTMLButtonElement).blur()
}

function onReplayKey(event: KeyboardEvent) {
  if (!canReplay.value || !frame.value?.getClientRects().length || event.defaultPrevented
    || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
    || event.key.toLowerCase() !== 'r') return
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return
  event.preventDefault()
  replayStep()
}

function loadStage() {
  stop()
  const doc = frame.value?.contentDocument
  stage = (frame.value?.contentWindow as (Window & { ArchifyStoryStage?: StoryStage }) | null)?.ArchifyStoryStage
  if (!stage || !doc) {
    error.value = props.errorHint
    return
  }
  initialPreset = doc.documentElement.dataset.preset
  stage.setTheme?.(resolvedTheme.value)
  if (props.preset) stage.setPreset?.(props.preset)
  const style = doc.createElement('style')
  // Slidev preloads hidden slides. CSS animations recreated on reveal must start paused.
  style.textContent = `
    body { padding: 0; overflow: hidden; }
    .shell { width: 100%; }
    .shell > :not(.canvas-wrap) { display: none; }
    .canvas-wrap { padding: 0; border: 0; }
    .stage-pane > svg { width: 100%; height: 100vh; border-radius: 0; }
    .stage-pane svg, .stage-pane svg * { animation-play-state: paused !important; }
    .stage-pane [id^="story-source-hl"] { fill-opacity: 0.3 !important; }
  `
  doc.head.append(style)
  showStep(false)
  ready.value = true
}

watch(resolvedTheme, (theme) => stage?.setTheme?.(theme))
watch(() => props.preset, (preset) => {
  if (preset ?? initialPreset) stage?.setPreset?.((preset ?? initialPreset)!)
})
watch(
  () => [props.step, props.active] as const,
  ([step, active], [previousStep, wasActive]) => {
    if (!active) loopStep.value = props.loopByDefault
    showStep(active && wasActive && (loopStep.value || step === previousStep + 1))
  },
  { flush: 'post' },
)
onMounted(() => window.addEventListener('keydown', onReplayKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onReplayKey)
  stop()
})
</script>

<template>
  <div class="story" :class="{ 'full-bleed': fullBleed, 'fill-stage': fill }" :data-theme="resolvedTheme">
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-else>
      <button v-if="!hideLoop" class="loop" type="button" :aria-pressed="loopStep" :disabled="!ready || !active" @click="toggleLoop">
        Loop step <span aria-hidden="true">{{ loopStep ? 'On' : 'Off' }}</span>
      </button>
      <iframe
        ref="frame"
        :src="src"
        :title="title"
        :class="{ ready }"
        tabindex="-1"
        @load="loadStage"
      />
    </template>
  </div>
</template>

<style scoped>
.story {
  --story-bg: var(--archify-bg, #f4f5f7);
  --story-text: var(--archify-text, #111827);
  --story-surface: var(--archify-surface, #ffffff);
  --story-border: var(--archify-border, #94a3b8);
  color: var(--story-text);
}

.story[data-theme="dark"] {
  --story-bg: var(--archify-bg, #0b1220);
  --story-text: var(--archify-text, #e2e8f0);
  --story-surface: var(--archify-surface, #0b1220);
  --story-border: var(--archify-border, #64748b);
}

iframe {
  display: block;
  width: min(100%, 700px);
  aspect-ratio: 16 / 9;
  margin-inline: auto;
  border: 0;
  border-radius: 12px;
  pointer-events: none;
  visibility: hidden;
}

.ready {
  visibility: visible;
}

.loop {
  display: block;
  margin: 0 auto 0.4rem;
  padding: 0.15rem 0.65rem;
  border: 1px solid var(--story-border);
  border-radius: 0.45rem;
  font-size: 0.8rem;
  background: var(--story-surface);
  color: var(--story-text);
}

.loop:not(:disabled) {
  cursor: pointer;
}

.loop:disabled {
  opacity: 0.45;
}

.loop span {
  margin-inline-start: 0.4em;
  font-weight: 600;
}

.full-bleed {
  position: absolute;
  inset: 0;
  background: var(--story-bg);
}

.fill-stage {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: var(--story-bg);
}

.full-bleed iframe,
.fill-stage iframe {
  width: 100%;
  height: 100%;
  aspect-ratio: auto;
  border-radius: 0;
}

.full-bleed .loop,
.fill-stage .loop {
  position: absolute;
  z-index: 1;
  top: 0.4rem;
  right: 0.75rem;
  margin: 0;
  background: var(--story-surface);
}
</style>
