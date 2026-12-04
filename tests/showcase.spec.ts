import { expect, test, type Page } from '@playwright/test'

const browserErrors = new WeakMap<Page, string[]>()

test.beforeEach(({ page }) => {
  const errors: string[] = []
  browserErrors.set(page, errors)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
})

test.afterEach(({ page }) => {
  expect(browserErrors.get(page)).toEqual([])
})

test('viewer follows theme without reloading and forwards navigation outside inputs', async ({ page }) => {
  await page.goto('/2')
  const frame = page.locator('iframe[title="AI Agent Runtime — Baseline"]')
  await expect(frame).toHaveClass('ready')
  const body = page.frameLocator('iframe[title="AI Agent Runtime — Baseline"]').locator('body')
  await expect(page.locator('html')).toHaveClass(/light/)
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('light')
  await frame.evaluate((element: HTMLIFrameElement) => { (element.contentWindow as Window & { marker?: number }).marker = 1 })
  await body.click({ position: { x: 10, y: 10 } })
  await page.keyboard.press('d')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('dark')
  expect(await frame.evaluate((element: HTMLIFrameElement) => (element.contentWindow as Window & { marker?: number }).marker)).toBe(1)
  await body.evaluate(element => {
    const input = element.ownerDocument.createElement('input')
    element.append(input)
    input.focus()
  })
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\/2$/)
  await body.click({ position: { x: 10, y: 10 } })
  await page.keyboard.press('Space')
  await expect(page).toHaveURL(/\/3$/)
  const nextFrame = page.locator('iframe[title="AI Agent Runtime — Optimized"]')
  await expect(nextFrame).toHaveClass('ready')
  await expect.poll(() => nextFrame.evaluate((element: HTMLIFrameElement) => ({
    root: element.contentDocument?.documentElement.dataset.preset,
    svg: element.contentDocument?.querySelector<SVGElement>('.diagram-container > svg')?.dataset.preset,
  }))).toEqual({ root: 'blueprint', svg: 'blueprint' })
})

test('story and side panel follow theme without resetting the current beat', async ({ page }) => {
  await page.goto('/7')
  const frame = page.locator('.fill-stage iframe')
  await expect(frame).toHaveClass('ready')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.panel-progress')).toHaveText('2 / 3')
  const before = await frame.evaluate((element: HTMLIFrameElement) => {
    const stage = (element.contentWindow as any).ArchifyStoryStage
    ;(element.contentWindow as any).marker = 2
    return stage.state().time
  })
  await page.keyboard.press('d')
  await expect(page.locator('.side-panel')).toHaveAttribute('data-theme', 'dark')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('dark')
  const after = await frame.evaluate((element: HTMLIFrameElement) => ({
    time: (element.contentWindow as any).ArchifyStoryStage.state().time,
    marker: (element.contentWindow as any).marker,
  }))
  expect(after.time).toBeGreaterThanOrEqual(before)
  expect(after.marker).toBe(2)
  await expect(page.locator('.panel-progress')).toHaveText('2 / 3')
})

test('fill layouts leave room for their headers and explainer shortcuts work', async ({ page }) => {
  for (const [slide, selector] of [['2', '.viewer'], ['8', '.explainer-wrap']]) {
    await page.goto(`/${slide}`)
    const wrapper = page.locator(`${selector}.fill`)
    await expect(wrapper.locator('iframe')).toHaveClass('ready')
    const bounds = await wrapper.evaluate(element => ({
      top: element.getBoundingClientRect().top,
      headerBottom: element.parentElement!.previousElementSibling!.getBoundingClientRect().bottom,
    }))
    expect(bounds.top).toBeGreaterThanOrEqual(bounds.headerBottom - 1)
  }
  const frame = page.locator('.explainer-wrap iframe')
  await frame.evaluate((element: HTMLIFrameElement) => { (element.contentWindow as any).marker = 3 })
  await page.frameLocator('.explainer-wrap iframe').locator('body').click({ position: { x: 10, y: 10 } })
  await page.keyboard.press('d')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('dark')
  expect(await frame.evaluate((element: HTMLIFrameElement) => (element.contentWindow as any).marker)).toBe(3)
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/\/7/)
})

test('delta viewers receive the active theme before display and on toggle', async ({ page }) => {
  await page.route('**/diagrams/agent-turn-baseline.html?*', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html data-theme="dark"><head></head><body><main class="proof-page"><section class="canvas" data-view="delta"><svg></svg></section></main></body></html>',
  }))
  await page.goto('/2')
  const frame = page.locator('iframe[title="AI Agent Runtime — Baseline"]')
  await expect(frame).toHaveClass('ready')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('light')
  await page.keyboard.press('d')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('dark')
})

test('full-bleed story starts in the preferred theme and applies its preset', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/9')
  const frame = page.locator('.full-bleed iframe')
  await expect(frame).toHaveClass('ready')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => ({
    theme: element.contentDocument?.documentElement.dataset.theme,
    preset: element.contentDocument?.documentElement.dataset.preset,
  }))).toEqual({ theme: 'dark', preset: 'blueprint' })
  await page.keyboard.press('d')
  await expect.poll(() => frame.evaluate((element: HTMLIFrameElement) => element.contentDocument?.documentElement.dataset.theme)).toBe('light')
})