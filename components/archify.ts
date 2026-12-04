import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue'

export type ArchifyTheme = 'auto' | 'light' | 'dark'

export interface StoryBeat {
  tag: string
  title: string
  summary: string
  invariants?: string[]
  snippet?: string
  meta?: string[]
}

export function useArchifyTheme(theme: () => ArchifyTheme) {
  let preference = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : undefined
  const readDark = () => {
    if (typeof document === 'undefined') return false
    const root = document.documentElement
    return root.classList.contains('dark') || (!root.classList.contains('light') && !!preference?.matches)
  }
  const isDark = ref(readDark())
  let observer: MutationObserver | undefined
  const sync = () => {
    isDark.value = readDark()
  }
  onMounted(() => {
    if (!preference && typeof window.matchMedia === 'function') preference = window.matchMedia('(prefers-color-scheme: dark)')
    sync()
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(sync)
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    }
    preference?.addEventListener('change', sync)
  })
  onUnmounted(() => {
    observer?.disconnect()
    preference?.removeEventListener('change', sync)
  })
  return computed<'light' | 'dark'>(() => {
    const selected = theme()
    return selected === 'auto' ? (isDark.value ? 'dark' : 'light') : selected
  })
}

export function forwardFrameKeys(doc: Document, emit: (direction: 'next' | 'previous') => void) {
  doc.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as HTMLElement | null
    if (target?.isContentEditable || target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.shiftKey) {
      event.preventDefault()
      event.stopPropagation()
      emit(event.key === 'ArrowLeft' ? 'previous' : 'next')
    }
    else if ((event.key === ' ' || event.key === 'Spacebar') && !target?.closest('button, a, [role="button"]')) {
      event.preventDefault()
      event.stopPropagation()
      emit(event.shiftKey ? 'previous' : 'next')
    }
    else if (!event.shiftKey && (event.key === 'd' || event.key === 'o')) {
      event.preventDefault()
      event.stopPropagation()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: event.key, code: event.code, bubbles: true }))
    }
  }, { capture: true })
}

export function setFrameTheme(frame: Ref<HTMLIFrameElement | null>, theme: 'light' | 'dark') {
  const doc = frame.value?.contentDocument
  if (doc) doc.documentElement.dataset.theme = theme
}