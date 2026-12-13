import lottie, { type AnimationItem } from 'lottie-web'
import pixcall, { type ColorMode, type PreferenceChangeEvent } from 'pixcall'
import {
  exportLottieToGif,
  pickGifExportDirectory,
  saveExportedGif,
  triggerGifDownload,
} from './gifExporter'
import { getStrings, type UiStrings } from './i18n'
import {
  extractLottieMeta,
  isRiveBuffer,
  parseLottieBuffer,
  type ParsedLottieBundle,
  type ParsedLottieItem,
} from './lottieParser'
import type { LoadedRiveSession } from './riveRuntime'
import { renderFrameToDataUrl } from './thumbnail'
import './style.css'

type BgMode = 'checker' | 'light' | 'dark' | 'black'
type LoopMode = 'loop' | 'bounce' | 'once'

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2]

interface AppState {
  inPixcall: boolean
  entryId: string | null
  localFilePath: string | null
  libraryPath: string | null
  locale: string
  colorMode: 'light' | 'dark'
  fileName: string
  bundle: ParsedLottieBundle | null
  riveBuffer: ArrayBuffer | null
  activeAnimIndex: number
  isPlaying: boolean
  speed: number
  loopMode: LoopMode
  direction: 1 | -1
  bgMode: BgMode
  zoom: number
  panX: number
  panY: number
  currentFrame: number
  totalFrames: number
  showJson: boolean
  jsonFormat: 'pretty' | 'raw'
}

const state: AppState = {
  inPixcall: false,
  entryId: null,
  localFilePath: null,
  libraryPath: null,
  locale: navigator.language || 'zh-CN',
  colorMode: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  fileName: '',
  bundle: null,
  riveBuffer: null,
  activeAnimIndex: 0,
  isPlaying: true,
  speed: 1,
  loopMode: 'loop',
  direction: 1,
  bgMode: 'checker',
  zoom: 1,
  panX: 0,
  panY: 0,
  currentFrame: 0,
  totalFrames: 1,
  showJson: false,
  jsonFormat: 'pretty',
}

const rootEl = document.getElementById('app') as HTMLDivElement
let animInstance: AnimationItem | null = null
let riveSession: LoadedRiveSession | null = null
let cleanupResize: (() => void) | null = null
let toastTimer: number | undefined

function strings(): UiStrings {
  return getStrings(state.locale)
}

function resolveColorMode(mode?: ColorMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark'
  if (mode === 'light') return 'light'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyTheme() {
  document.documentElement.dataset.colorMode = state.colorMode
}

function destroyAnimation() {
  if (cleanupResize) {
    cleanupResize()
    cleanupResize = null
  }
  if (animInstance) {
    animInstance.destroy()
    animInstance = null
  }
  if (riveSession) {
    riveSession.destroy()
    riveSession = null
  }
}

function showToast(message: string) {
  let toastEl = document.querySelector<HTMLDivElement>('.toast')
  if (!toastEl) {
    toastEl = document.createElement('div')
    toastEl.className = 'toast'
    rootEl.appendChild(toastEl)
  }
  toastEl.textContent = message
  toastEl.classList.add('visible')
  if (toastTimer) {
    window.clearTimeout(toastTimer)
  }
  toastTimer = window.setTimeout(() => {
    toastEl?.classList.remove('visible')
  }, 2000)
}

function renderLoading() {
  destroyAnimation()
  rootEl.innerHTML = `
    <div class="center-state">
      <div class="spinner"></div>
      <div>${strings().loading}</div>
    </div>
  `
}

function renderError(detail: string) {
  destroyAnimation()
  const div = document.createElement('div')
  div.className = 'center-state'

  const title = document.createElement('div')
  title.className = 'error-text'
  title.textContent = `${strings().loadError}: ${detail}`
  div.appendChild(title)

  rootEl.innerHTML = ''
  rootEl.appendChild(div)
}

function renderPlainJsonFallback(formattedJson: string) {
  destroyAnimation()
  const s = strings()
  const wrapper = document.createElement('div')
  wrapper.className = 'plain-json-view'

  const banner = document.createElement('div')
  banner.className = 'plain-json-banner'
  const h2 = document.createElement('h2')
  h2.textContent = s.notLottieTitle
  const p = document.createElement('p')
  p.textContent = s.notLottieDesc
  banner.append(h2, p)

  const pre = document.createElement('pre')
  pre.className = 'plain-json-code'
  pre.textContent =
    formattedJson.length > 200_000
      ? `${formattedJson.slice(0, 200_000)}\n\n… (truncated)`
      : formattedJson

  wrapper.append(banner, pre)
  rootEl.innerHTML = ''
  rootEl.appendChild(wrapper)
}

function renderStandaloneDropzone() {
  destroyAnimation()
  const s = strings()
  rootEl.innerHTML = `
    <div class="center-state">
      <div class="drop-card" id="drop-card">
        <h2>${s.standaloneTitle}</h2>
        <p>${s.standaloneHint}</p>
        <input type="file" id="file-input" accept=".json,.lottie,.lot,.riv" hidden />
        <button class="btn btn-primary" id="pick-file-btn">${s.pickFile}</button>
      </div>
    </div>
  `

  const dropCard = document.getElementById('drop-card') as HTMLDivElement
  const fileInput = document.getElementById('file-input') as HTMLInputElement
  const pickBtn = document.getElementById('pick-file-btn') as HTMLButtonElement

  const openFile = async (file: File) => {
    renderLoading()
    try {
      const buffer = await file.arrayBuffer()
      loadFromBuffer(buffer, file.name)
    } catch (err) {
      renderError(err instanceof Error ? err.message : String(err))
    }
  }

  pickBtn.addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0]
    if (file) openFile(file)
  })

  dropCard.addEventListener('dragover', (e) => {
    e.preventDefault()
    dropCard.classList.add('dragover')
  })
  dropCard.addEventListener('dragleave', () => {
    dropCard.classList.remove('dragover')
  })
  dropCard.addEventListener('drop', (e) => {
    e.preventDefault()
    dropCard.classList.remove('dragover')
    const file = e.dataTransfer?.files?.[0]
    if (file) openFile(file)
  })
}

function getActiveItem(): ParsedLottieItem | null {
  if (!state.bundle) return null
  return state.bundle.animations[state.activeAnimIndex] ?? state.bundle.animations[0] ?? null
}

function svgIcon(kind: 'play' | 'pause' | 'prev' | 'next' | 'loop' | 'thumb' | 'code'): string {
  switch (kind) {
    case 'play':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>`
    case 'pause':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>`
    case 'prev':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>`
    case 'next':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>`
    case 'loop':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`
    case 'thumb':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`
    case 'code':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`
  }
}

function loopModeLabel(mode: LoopMode): string {
  const s = strings()
  if (mode === 'bounce') return s.loopModeBounce
  if (mode === 'once') return s.loopModeOnce
  return s.loopModeLoop
}

function renderPlayer() {
  const item = getActiveItem()
  if (!item || !state.bundle) return

  destroyAnimation()
  const s = strings()
  const meta = extractLottieMeta(item.data)
  state.totalFrames = meta.totalFrames
  state.currentFrame = 0
  state.direction = 1
  state.isPlaying = true
  state.panX = 0
  state.panY = 0

  const formatLabel = state.bundle.kind === 'dotlottie' ? 'dotLottie' : 'Lottie JSON'
  const animSelectorHtml =
    state.bundle.animations.length > 1
      ? `<select class="select-control" id="anim-select" title="${s.animationLabel}">
          ${state.bundle.animations
            .map(
              (a, idx) =>
                `<option value="${idx}" ${idx === state.activeAnimIndex ? 'selected' : ''}>${a.name}</option>`
            )
            .join('')}
        </select>`
      : ''

  rootEl.innerHTML = `
    <div class="viewer-shell">
      <div class="viewer-main">
        <div class="top-bar">
          <div class="top-group">
            <div class="pill-bar">
              <span class="badge badge-accent">${formatLabel}</span>
              <span class="badge">${meta.width} × ${meta.height}</span>
              <span class="sep"></span>
              <span class="badge">${meta.fps} fps</span>
              <span class="sep"></span>
              <span class="badge">${meta.durationSeconds.toFixed(2)}s</span>
              <span class="sep"></span>
              <span class="badge">${meta.layerCount} ${s.layersUnit}</span>
            </div>
            ${animSelectorHtml}
          </div>
          <div class="top-group">
            <div class="pill-bar">
              <button class="btn" id="zoom-fit-btn" title="${s.zoomFit}">${s.zoomFit}</button>
              <button class="btn" id="zoom-100-btn" title="${s.zoomReset}">100%</button>
              <span class="badge" id="zoom-readout">100%</span>
            </div>
            ${
              state.inPixcall
                ? `<button class="btn btn-pill" id="set-thumb-btn" title="${s.setThumb}">
                    ${svgIcon('thumb')}
                    <span>${s.setThumb}</span>
                  </button>`
                : ''
            }
            <button class="btn btn-pill" id="export-gif-btn" title="${s.exportGif}">
              <span>${s.exportGif}</span>
            </button>
            <button class="btn btn-pill ${state.showJson ? 'btn-active' : ''}" id="toggle-json-btn" title="${s.viewJson}">
              ${svgIcon('code')}
              <span>${s.viewJson}</span>
            </button>
          </div>
        </div>

        <div class="stage-viewport bg-${state.bgMode}" id="stage-viewport">
          <div class="stage-transform" id="stage-transform">
            <div class="lottie-frame" id="lottie-container" style="width:${meta.width}px;height:${meta.height}px;"></div>
          </div>
        </div>

        <div class="dock-wrap">
          <div class="dock">
            <div class="timeline-row">
              <input
                class="scrubber"
                id="frame-scrubber"
                type="range"
                min="0"
                max="${Math.max(1, meta.totalFrames - 1)}"
                step="1"
                value="0"
              />
              <span class="time-readout" id="frame-readout">0 / ${meta.totalFrames} ${s.framesUnit}</span>
            </div>

            <div class="controls-row">
              <div class="controls-group">
                <button class="btn btn-icon" id="prev-frame-btn" title="${s.prevFrame}">${svgIcon('prev')}</button>
                <button class="btn btn-primary btn-icon" id="play-toggle-btn" title="${s.pause}">${svgIcon('pause')}</button>
                <button class="btn btn-icon" id="next-frame-btn" title="${s.nextFrame}">${svgIcon('next')}</button>
                <button class="btn ${state.loopMode !== 'once' ? 'btn-active' : ''}" id="loop-mode-btn">
                  ${svgIcon('loop')}
                  <span id="loop-mode-text">${loopModeLabel(state.loopMode)}</span>
                </button>
              </div>

              <div class="controls-group">
                <select class="select-control" id="speed-select" title="${s.speed}">
                  ${SPEED_OPTIONS.map(
                    (sp) => `<option value="${sp}" ${sp === state.speed ? 'selected' : ''}>${sp}x</option>`
                  ).join('')}
                </select>

                <div class="bg-swatches" title="${s.background}">
                  <button class="swatch swatch-checker ${state.bgMode === 'checker' ? 'active' : ''}" data-bg="checker" title="${s.bgChecker}"></button>
                  <button class="swatch swatch-light ${state.bgMode === 'light' ? 'active' : ''}" data-bg="light" title="${s.bgLight}"></button>
                  <button class="swatch swatch-dark ${state.bgMode === 'dark' ? 'active' : ''}" data-bg="dark" title="${s.bgDark}"></button>
                  <button class="swatch swatch-black ${state.bgMode === 'black' ? 'active' : ''}" data-bg="black" title="${s.bgBlack}"></button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <aside class="json-drawer ${state.showJson ? '' : 'hidden'}" id="json-drawer">
        <div class="json-drawer-header">
          <div class="json-drawer-title">
            <span>${s.jsonTitle}</span>
            <span class="json-drawer-size" id="json-size-label"></span>
          </div>
          <div class="json-drawer-actions">
            <button class="btn ${state.jsonFormat === 'pretty' ? 'btn-active' : ''}" id="json-pretty-btn">${s.jsonPretty}</button>
            <button class="btn ${state.jsonFormat === 'raw' ? 'btn-active' : ''}" id="json-raw-btn">${s.jsonRaw}</button>
            <button class="btn" id="json-copy-btn">${s.copyJson}</button>
            <button class="btn btn-icon" id="json-close-btn" title="${s.close}">×</button>
          </div>
        </div>
        <div class="json-drawer-body">
          <pre class="json-drawer-code" id="json-code"></pre>
        </div>
        <div class="json-drawer-footer hidden" id="json-footer">
          <button class="btn btn-pill" id="json-show-full-btn">${s.showFullJson}</button>
        </div>
      </aside>
    </div>
  `

  const viewport = document.getElementById('stage-viewport') as HTMLDivElement
  const transformEl = document.getElementById('stage-transform') as HTMLDivElement
  const lottieContainer = document.getElementById('lottie-container') as HTMLDivElement
  const scrubber = document.getElementById('frame-scrubber') as HTMLInputElement
  const frameReadout = document.getElementById('frame-readout') as HTMLSpanElement
  const playToggleBtn = document.getElementById('play-toggle-btn') as HTMLButtonElement
  const prevBtn = document.getElementById('prev-frame-btn') as HTMLButtonElement
  const nextBtn = document.getElementById('next-frame-btn') as HTMLButtonElement
  const loopBtn = document.getElementById('loop-mode-btn') as HTMLButtonElement
  const loopText = document.getElementById('loop-mode-text') as HTMLSpanElement
  const speedSelect = document.getElementById('speed-select') as HTMLSelectElement
  const zoomFitBtn = document.getElementById('zoom-fit-btn') as HTMLButtonElement
  const zoom100Btn = document.getElementById('zoom-100-btn') as HTMLButtonElement
  const zoomReadout = document.getElementById('zoom-readout') as HTMLSpanElement
  const animSelect = document.getElementById('anim-select') as HTMLSelectElement | null
  const setThumbBtn = document.getElementById('set-thumb-btn') as HTMLButtonElement | null
  const exportGifBtn = document.getElementById('export-gif-btn') as HTMLButtonElement | null
  const toggleJsonBtn = document.getElementById('toggle-json-btn') as HTMLButtonElement
  const jsonDrawer = document.getElementById('json-drawer') as HTMLElement
  const jsonCodeEl = document.getElementById('json-code') as HTMLPreElement
  const jsonSizeLabel = document.getElementById('json-size-label') as HTMLSpanElement
  const jsonPrettyBtn = document.getElementById('json-pretty-btn') as HTMLButtonElement
  const jsonRawBtn = document.getElementById('json-raw-btn') as HTMLButtonElement
  const jsonCopyBtn = document.getElementById('json-copy-btn') as HTMLButtonElement
  const jsonCloseBtn = document.getElementById('json-close-btn') as HTMLButtonElement
  const jsonFooter = document.getElementById('json-footer') as HTMLDivElement
  const jsonShowFullBtn = document.getElementById('json-show-full-btn') as HTMLButtonElement

  const JSON_PREVIEW_LIMIT = 250_000
  let showFullJson = false
  let cachedPretty: string | null = null
  let cachedRaw: string | null = null

  const getJsonText = (fmt: 'pretty' | 'raw'): string => {
    if (fmt === 'raw') {
      if (cachedRaw === null) {
        cachedRaw = item.rawText ?? JSON.stringify(item.data)
      }
      return cachedRaw
    }
    if (cachedPretty === null) {
      cachedPretty = JSON.stringify(item.data, null, 2)
    }
    return cachedPretty
  }

  const updateJsonDrawerContent = () => {
    const fullText = getJsonText(state.jsonFormat)
    const kb = (new Blob([fullText]).size / 1024).toFixed(1)
    jsonSizeLabel.textContent = `${kb} KB`
    jsonPrettyBtn.classList.toggle('btn-active', state.jsonFormat === 'pretty')
    jsonRawBtn.classList.toggle('btn-active', state.jsonFormat === 'raw')

    if (!showFullJson && fullText.length > JSON_PREVIEW_LIMIT) {
      jsonCodeEl.textContent = `${fullText.slice(0, JSON_PREVIEW_LIMIT)}\n\n…`
      jsonFooter.classList.remove('hidden')
    } else {
      jsonCodeEl.textContent = fullText
      jsonFooter.classList.add('hidden')
    }
  }

  const setJsonDrawerOpen = (open: boolean) => {
    state.showJson = open
    jsonDrawer.classList.toggle('hidden', !open)
    toggleJsonBtn.classList.toggle('btn-active', open)
    if (open) {
      updateJsonDrawerContent()
    }
    requestAnimationFrame(() => fitToViewport())
  }

  toggleJsonBtn.addEventListener('click', () => setJsonDrawerOpen(!state.showJson))
  jsonCloseBtn.addEventListener('click', () => setJsonDrawerOpen(false))
  jsonPrettyBtn.addEventListener('click', () => {
    state.jsonFormat = 'pretty'
    showFullJson = false
    updateJsonDrawerContent()
  })
  jsonRawBtn.addEventListener('click', () => {
    state.jsonFormat = 'raw'
    showFullJson = false
    updateJsonDrawerContent()
  })
  jsonShowFullBtn.addEventListener('click', () => {
    showFullJson = true
    updateJsonDrawerContent()
  })
  jsonCopyBtn.addEventListener('click', async () => {
    const fullText = getJsonText(state.jsonFormat)
    try {
      if (state.inPixcall) {
        await pixcall.clipboard.copyText(fullText)
      } else {
        await navigator.clipboard.writeText(fullText)
      }
      showToast(strings().jsonCopied)
    } catch {
      showToast(strings().copyFailed)
    }
  })

  if (state.showJson) {
    updateJsonDrawerContent()
  }

  const updateTransform = () => {
    transformEl.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`
    zoomReadout.textContent = `${Math.round(state.zoom * 100)}%`
  }

  const fitToViewport = () => {
    const rect = viewport.getBoundingClientRect()
    const padX = 80
    const padY = 180
    const availW = Math.max(120, rect.width - padX)
    const availH = Math.max(120, rect.height - padY)
    const fitScale = Math.min(availW / meta.width, availH / meta.height, 2)
    state.zoom = Math.max(0.1, Math.round(fitScale * 100) / 100)
    state.panX = 0
    state.panY = 0
    updateTransform()
  }

  const updatePlayButton = () => {
    playToggleBtn.innerHTML = svgIcon(state.isPlaying ? 'pause' : 'play')
    playToggleBtn.title = state.isPlaying ? strings().pause : strings().play
  }

  const updateFrameUi = (frame: number) => {
    const rounded = Math.max(0, Math.min(Math.round(frame), Math.max(0, state.totalFrames - 1)))
    state.currentFrame = rounded
    scrubber.value = String(rounded)
    frameReadout.textContent = `${rounded} / ${state.totalFrames} ${strings().framesUnit}`
  }

  const anim = lottie.loadAnimation({
    container: lottieContainer,
    renderer: 'svg',
    loop: state.loopMode === 'loop',
    autoplay: true,
    animationData: structuredClone(item.data),
  })
  animInstance = anim
  anim.setSpeed(state.speed)

  anim.addEventListener('enterFrame', (event) => {
    const e = event as { currentTime?: number }
    if (typeof e.currentTime === 'number') {
      updateFrameUi(e.currentTime)
    }
  })

  anim.addEventListener('complete', () => {
    if (state.loopMode === 'bounce') {
      state.direction = state.direction === 1 ? -1 : 1
      anim.setDirection(state.direction)
      anim.play()
    } else if (state.loopMode === 'once') {
      state.isPlaying = false
      updatePlayButton()
    }
  })

  fitToViewport()

  playToggleBtn.addEventListener('click', togglePlay)
  prevBtn.addEventListener('click', () => stepFrame(-1))
  nextBtn.addEventListener('click', () => stepFrame(1))

  scrubber.addEventListener('input', () => {
    const targetFrame = Number(scrubber.value)
    if (!Number.isFinite(targetFrame)) return
    state.isPlaying = false
    updatePlayButton()
    anim.goToAndStop(targetFrame, true)
    updateFrameUi(targetFrame)
  })

  loopBtn.addEventListener('click', () => {
    const order: LoopMode[] = ['loop', 'bounce', 'once']
    const nextIdx = (order.indexOf(state.loopMode) + 1) % order.length
    state.loopMode = order[nextIdx]
    state.direction = 1
    anim.setDirection(1)
    anim.loop = state.loopMode === 'loop'
    loopText.textContent = loopModeLabel(state.loopMode)
    loopBtn.classList.toggle('btn-active', state.loopMode !== 'once')
    if (!state.isPlaying && state.loopMode !== 'once') {
      state.isPlaying = true
      anim.play()
      updatePlayButton()
    }
  })

  speedSelect.addEventListener('change', () => {
    const sp = Number(speedSelect.value)
    if (Number.isFinite(sp) && sp > 0) {
      state.speed = sp
      anim.setSpeed(sp)
    }
  })

  rootEl.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.bg as BgMode | undefined
      if (!mode) return
      state.bgMode = mode
      viewport.className = `stage-viewport bg-${mode}`
      rootEl.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'))
      btn.classList.add('active')
    })
  })

  zoomFitBtn.addEventListener('click', fitToViewport)
  zoom100Btn.addEventListener('click', () => {
    state.zoom = 1
    state.panX = 0
    state.panY = 0
    updateTransform()
  })

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
      state.zoom = Math.max(0.1, Math.min(8, state.zoom * factor))
      updateTransform()
    },
    { passive: false }
  )

  let dragging = false
  let dragStartX = 0
  let dragStartY = 0
  let originPanX = 0
  let originPanY = 0

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    dragging = true
    dragStartX = e.clientX
    dragStartY = e.clientY
    originPanX = state.panX
    originPanY = state.panY
    viewport.setPointerCapture(e.pointerId)
  })

  viewport.addEventListener('pointermove', (e) => {
    if (!dragging) return
    state.panX = originPanX + (e.clientX - dragStartX)
    state.panY = originPanY + (e.clientY - dragStartY)
    updateTransform()
  })

  const endDrag = (e: PointerEvent) => {
    if (!dragging) return
    dragging = false
    if (viewport.hasPointerCapture(e.pointerId)) {
      viewport.releasePointerCapture(e.pointerId)
    }
  }
  viewport.addEventListener('pointerup', endDrag)
  viewport.addEventListener('pointercancel', endDrag)

  animSelect?.addEventListener('change', () => {
    state.activeAnimIndex = Number(animSelect.value) || 0
    renderPlayer()
  })

  setThumbBtn?.addEventListener('click', async () => {
    const active = getActiveItem()
    if (!active || !setThumbBtn) return
    setThumbBtn.disabled = true
    const labelSpan = setThumbBtn.querySelector('span')
    if (labelSpan) labelSpan.textContent = strings().settingThumb
    try {
      const dataUrl = await renderFrameToDataUrl(active.data, state.currentFrame)
      await pixcall.entries.customizeThumb(dataUrl)
      if (state.entryId) {
        await pixcall.storage.set(`auto-thumb-v2:${state.entryId}`, 'manual').catch(() => {})
      }
      showToast(strings().thumbSaved)
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      showToast(`${strings().thumbFailed}: ${detail}`)
    } finally {
      setThumbBtn.disabled = false
      if (labelSpan) labelSpan.textContent = strings().setThumb
    }
  })

  exportGifBtn?.addEventListener('click', async () => {
    const active = getActiveItem()
    if (!active || !exportGifBtn) return
    exportGifBtn.disabled = true
    const labelSpan = exportGifBtn.querySelector('span')
    try {
      const baseName = (state.fileName || active.name).replace(/\.(json|lottie|lot)$/i, '')
      let target: Awaited<ReturnType<typeof pickGifExportDirectory>> | null = null
      if (state.inPixcall) {
        target = await pickGifExportDirectory({
          entryId: state.entryId,
          localFilePath: state.localFilePath,
          libraryPath: state.libraryPath,
          locale: state.locale,
        })
        if (target.canceled) {
          return
        }
      }

      if (labelSpan) labelSpan.textContent = strings().exportingGif
      const bg =
        state.bgMode === 'light'
          ? '#f8fafc'
          : state.bgMode === 'dark'
            ? '#1e232d'
            : state.bgMode === 'black'
              ? '#000000'
              : null
      const gif = await exportLottieToGif(active.data, {
        fps: 20,
        maxDimension: 360,
        backgroundColor: bg,
      })

      if (target && !target.canceled) {
        try {
          const savedMode = await saveExportedGif(gif, baseName, target)
          showToast(savedMode === 'library' ? strings().gifSavedToLib : strings().gifDownloaded)
        } catch {
          triggerGifDownload(gif.bytes, `${baseName}.gif`)
          showToast(strings().gifDownloaded)
        }
      } else {
        triggerGifDownload(gif.bytes, `${baseName}.gif`)
        showToast(strings().gifDownloaded)
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      showToast(`${strings().gifFailed}: ${detail}`)
    } finally {
      exportGifBtn.disabled = false
      if (labelSpan) labelSpan.textContent = strings().exportGif
    }
  })

  window.addEventListener('resize', fitToViewport, { passive: true })
  cleanupResize = () => window.removeEventListener('resize', fitToViewport)

  // Automatically replace default text thumbnail on first open in Pixcall
  void maybeAutoUpdateThumbnail(item)
}

async function maybeAutoUpdateThumbnail(item: ParsedLottieItem) {
  if (!state.inPixcall || !state.entryId) return
  const storageKey = `auto-thumb-v2:${state.entryId}`
  try {
    const existing = await pixcall.storage.get(storageKey)
    if (existing) return
  } catch {
    // Storage may not be granted in older versions; continue best-effort
  }

  try {
    const meta = extractLottieMeta(item.data)
    const targetFrame = Math.round(meta.totalFrames * 0.45)
    const dataUrl = await renderFrameToDataUrl(item.data, targetFrame, {
      autoFallbackIfBlank: true,
    })
    await pixcall.entries.customizeThumb(dataUrl)
    await pixcall.storage.set(storageKey, 'auto').catch(() => {})
  } catch {
    // Silent fallback — user can still click manual Set Thumbnail button
  }
}

function togglePlay() {
  if (riveSession) {
    if (state.isPlaying) {
      riveSession.rive.pause()
      state.isPlaying = false
    } else {
      riveSession.rive.play()
      state.isPlaying = true
    }
    const playToggleBtn = document.getElementById('play-toggle-btn') as HTMLButtonElement | null
    if (playToggleBtn) {
      playToggleBtn.innerHTML = svgIcon(state.isPlaying ? 'pause' : 'play')
      playToggleBtn.title = state.isPlaying ? strings().pause : strings().play
    }
    return
  }
  if (!animInstance) return
  if (state.isPlaying) {
    animInstance.pause()
    state.isPlaying = false
  } else {
    if (
      state.loopMode === 'once' &&
      state.currentFrame >= Math.max(0, state.totalFrames - 1)
    ) {
      animInstance.goToAndPlay(0, true)
    } else {
      animInstance.play()
    }
    state.isPlaying = true
  }
  const playToggleBtn = document.getElementById('play-toggle-btn') as HTMLButtonElement | null
  if (playToggleBtn) {
    playToggleBtn.innerHTML = svgIcon(state.isPlaying ? 'pause' : 'play')
    playToggleBtn.title = state.isPlaying ? strings().pause : strings().play
  }
}

function stepFrame(delta: number) {
  if (!animInstance) return
  state.isPlaying = false
  const next = Math.max(
    0,
    Math.min(state.currentFrame + delta, Math.max(0, state.totalFrames - 1))
  )
  animInstance.goToAndStop(next, true)
  state.currentFrame = next
  const scrubber = document.getElementById('frame-scrubber') as HTMLInputElement | null
  const frameReadout = document.getElementById('frame-readout') as HTMLSpanElement | null
  const playToggleBtn = document.getElementById('play-toggle-btn') as HTMLButtonElement | null
  if (scrubber) scrubber.value = String(next)
  if (frameReadout) {
    frameReadout.textContent = `${next} / ${state.totalFrames} ${strings().framesUnit}`
  }
  if (playToggleBtn) {
    playToggleBtn.innerHTML = svgIcon('play')
    playToggleBtn.title = strings().play
  }
}

async function renderRivePlayer(buffer: ArrayBuffer, fileName: string) {
  destroyAnimation()
  state.bundle = null
  state.riveBuffer = buffer
  state.fileName = fileName
  state.isPlaying = true
  state.panX = 0
  state.panY = 0

  const s = strings()
  const riveMod = await import('./riveRuntime')
  const { mountRiveCanvas, exportRiveToGif, renderRiveThumbnailDataUrl, StateMachineInputType } = riveMod

  const kb = (buffer.byteLength / 1024).toFixed(1)

  rootEl.innerHTML = `
    <div class="viewer-shell">
      <div class="viewer-main">
        <div class="top-bar">
          <div class="top-group">
            <div class="pill-bar">
              <span class="badge badge-accent">Rive</span>
              <span class="badge" id="rive-dims-badge">—</span>
              <span class="sep"></span>
              <span class="badge">${kb} KB</span>
            </div>
            <select class="select-control hidden" id="rive-artboard-select" title="${s.artboardLabel}"></select>
            <select class="select-control hidden" id="rive-track-select" title="${s.trackLabel}"></select>
          </div>
          <div class="top-group">
            <div class="pill-bar">
              <button class="btn" id="zoom-fit-btn" title="${s.zoomFit}">${s.zoomFit}</button>
              <button class="btn" id="zoom-100-btn" title="${s.zoomReset}">100%</button>
              <span class="badge" id="zoom-readout">100%</span>
            </div>
            ${
              state.inPixcall
                ? `<button class="btn btn-pill" id="set-thumb-btn" title="${s.setThumb}">
                    ${svgIcon('thumb')}
                    <span>${s.setThumb}</span>
                  </button>`
                : ''
            }
            <button class="btn btn-pill" id="export-gif-btn" title="${s.exportGif}">
              <span>${s.exportGif}</span>
            </button>
            <button class="btn btn-pill ${state.showJson ? 'btn-active' : ''}" id="toggle-rive-panel-btn" title="${s.rivePanel}">
              ${svgIcon('code')}
              <span>${s.rivePanel}</span>
            </button>
          </div>
        </div>

        <div class="stage-viewport bg-${state.bgMode}" id="stage-viewport" style="cursor:default;">
          <div class="stage-transform" id="stage-transform">
            <div class="lottie-frame" id="rive-frame" style="width:512px;height:512px;">
              <canvas id="rive-canvas" width="512" height="512"></canvas>
            </div>
          </div>
        </div>

        <div class="dock-wrap">
          <div class="dock" style="width:min(460px,100%);">
            <div class="controls-row">
              <div class="controls-group">
                <button class="btn btn-primary btn-icon" id="play-toggle-btn" title="${s.pause}">${svgIcon('pause')}</button>
                <button class="btn" id="rive-reset-btn">${s.riveReset}</button>
              </div>
              <div class="controls-group">
                <div class="bg-swatches" title="${s.background}">
                  <button class="swatch swatch-checker ${state.bgMode === 'checker' ? 'active' : ''}" data-bg="checker" title="${s.bgChecker}"></button>
                  <button class="swatch swatch-light ${state.bgMode === 'light' ? 'active' : ''}" data-bg="light" title="${s.bgLight}"></button>
                  <button class="swatch swatch-dark ${state.bgMode === 'dark' ? 'active' : ''}" data-bg="dark" title="${s.bgDark}"></button>
                  <button class="swatch swatch-black ${state.bgMode === 'black' ? 'active' : ''}" data-bg="black" title="${s.bgBlack}"></button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <aside class="json-drawer ${state.showJson ? '' : 'hidden'}" id="rive-drawer">
        <div class="json-drawer-header">
          <div class="json-drawer-title">
            <span>${s.rivePanelTitle}</span>
            <span class="json-drawer-size">${kb} KB</span>
          </div>
          <div class="json-drawer-actions">
            <button class="btn btn-icon" id="rive-drawer-close-btn" title="${s.close}">×</button>
          </div>
        </div>
        <div class="json-drawer-body" id="rive-drawer-body"></div>
      </aside>
    </div>
  `

  const viewport = document.getElementById('stage-viewport') as HTMLDivElement
  const transformEl = document.getElementById('stage-transform') as HTMLDivElement
  const riveFrame = document.getElementById('rive-frame') as HTMLDivElement
  const canvas = document.getElementById('rive-canvas') as HTMLCanvasElement
  const dimsBadge = document.getElementById('rive-dims-badge') as HTMLSpanElement
  const abSelect = document.getElementById('rive-artboard-select') as HTMLSelectElement
  const trackSelect = document.getElementById('rive-track-select') as HTMLSelectElement
  const zoomFitBtn = document.getElementById('zoom-fit-btn') as HTMLButtonElement
  const zoom100Btn = document.getElementById('zoom-100-btn') as HTMLButtonElement
  const zoomReadout = document.getElementById('zoom-readout') as HTMLSpanElement
  const playToggleBtn = document.getElementById('play-toggle-btn') as HTMLButtonElement
  const resetBtn = document.getElementById('rive-reset-btn') as HTMLButtonElement
  const setThumbBtn = document.getElementById('set-thumb-btn') as HTMLButtonElement | null
  const exportGifBtn = document.getElementById('export-gif-btn') as HTMLButtonElement
  const togglePanelBtn = document.getElementById('toggle-rive-panel-btn') as HTMLButtonElement
  const drawer = document.getElementById('rive-drawer') as HTMLElement
  const drawerCloseBtn = document.getElementById('rive-drawer-close-btn') as HTMLButtonElement
  const drawerBody = document.getElementById('rive-drawer-body') as HTMLDivElement

  const session = await mountRiveCanvas({
    canvas,
    buffer,
    autoplay: true,
  })
  riveSession = session

  const syncCanvasDimensions = () => {
    const w = Math.max(64, session.width)
    const h = Math.max(64, session.height)
    riveFrame.style.width = `${w}px`
    riveFrame.style.height = `${h}px`
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    session.rive.resizeDrawingSurfaceToCanvas()
    dimsBadge.textContent = `${w} × ${h}`
  }

  const updateTransform = () => {
    transformEl.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`
    zoomReadout.textContent = `${Math.round(state.zoom * 100)}%`
  }

  const fitToViewport = () => {
    const rect = viewport.getBoundingClientRect()
    const availW = Math.max(120, rect.width - 80)
    const availH = Math.max(120, rect.height - 170)
    const fitScale = Math.min(availW / Math.max(1, session.width), availH / Math.max(1, session.height), 2)
    state.zoom = Math.max(0.1, Math.round(fitScale * 100) / 100)
    state.panX = 0
    state.panY = 0
    updateTransform()
  }

  const populateTrackControls = () => {
    const ab = session.artboards.find((a) => a.name === session.activeArtboard) ?? session.artboards[0]
    if (!ab) return

    const options: Array<{ mode: 'stateMachine' | 'animation'; name: string; label: string }> = [
      ...ab.stateMachines.map((sm) => ({
        mode: 'stateMachine' as const,
        name: sm.name,
        label: `[${s.riveStateMachineTag}] ${sm.name}`,
      })),
      ...ab.animations.map((name) => ({
        mode: 'animation' as const,
        name,
        label: `[${s.riveAnimationTag}] ${name}`,
      })),
    ]

    if (options.length > 0) {
      trackSelect.classList.remove('hidden')
      trackSelect.innerHTML = options
        .map((opt) => {
          const val = `${opt.mode}::${opt.name}`
          const selected = opt.mode === session.activeMode && opt.name === session.activeTrackName
          return `<option value="${val.replace(/"/g, '&quot;')}" ${selected ? 'selected' : ''}>${opt.label}</option>`
        })
        .join('')
    } else {
      trackSelect.classList.add('hidden')
    }
  }

  const renderRiveDrawer = () => {
    drawerBody.innerHTML = ''

    // Section 1: State machine live inputs
    const inputsSec = document.createElement('div')
    inputsSec.className = 'rive-panel-section'
    const inputsHeading = document.createElement('div')
    inputsHeading.className = 'rive-panel-heading'
    inputsHeading.textContent = s.riveInputsTitle
    inputsSec.appendChild(inputsHeading)

    const liveInputs = session.getInputs()
    if (liveInputs.length === 0) {
      const empty = document.createElement('div')
      empty.style.fontSize = '12px'
      empty.style.color = 'var(--text-muted)'
      empty.style.lineHeight = '1.5'
      empty.textContent = s.riveNoInputs
      inputsSec.appendChild(empty)
    } else {
      for (const inp of liveInputs) {
        const row = document.createElement('div')
        row.className = 'rive-input-row'

        const nameEl = document.createElement('span')
        nameEl.className = 'rive-input-name'
        nameEl.title = inp.name
        nameEl.textContent = inp.name

        const ctrl = document.createElement('div')
        ctrl.className = 'rive-input-ctrl'

        if (inp.type === StateMachineInputType.Trigger) {
          const btn = document.createElement('button')
          btn.className = 'btn btn-primary'
          btn.style.height = '24px'
          btn.textContent = s.riveTriggerBtn
          btn.addEventListener('click', () => inp.fire())
          ctrl.appendChild(btn)
        } else if (inp.type === StateMachineInputType.Boolean) {
          const cb = document.createElement('input')
          cb.type = 'checkbox'
          cb.checked = Boolean(inp.value)
          cb.addEventListener('change', () => {
            inp.value = cb.checked
          })
          ctrl.appendChild(cb)
        } else if (inp.type === StateMachineInputType.Number) {
          const num = document.createElement('input')
          num.type = 'number'
          num.step = '1'
          num.className = 'rive-num-input'
          num.value = String(typeof inp.value === 'number' ? inp.value : 0)
          num.addEventListener('input', () => {
            const v = Number(num.value)
            if (Number.isFinite(v)) inp.value = v
          })
          ctrl.appendChild(num)
        }

        row.append(nameEl, ctrl)
        inputsSec.appendChild(row)
      }
    }
    drawerBody.appendChild(inputsSec)

    // Section 2: Artboards & tracks quick overview
    const ab = session.artboards.find((a) => a.name === session.activeArtboard) ?? session.artboards[0]
    if (ab && (ab.stateMachines.length > 0 || ab.animations.length > 0)) {
      const tracksSec = document.createElement('div')
      tracksSec.className = 'rive-panel-section'
      const h = document.createElement('div')
      h.className = 'rive-panel-heading'
      h.textContent = `${s.artboardLabel}: ${ab.name}`
      tracksSec.appendChild(h)

      const list = document.createElement('div')
      list.className = 'rive-chip-list'
      for (const sm of ab.stateMachines) {
        const chip = document.createElement('button')
        chip.className = `rive-chip ${session.activeMode === 'stateMachine' && session.activeTrackName === sm.name ? 'active' : ''}`
        chip.textContent = `${s.riveStateMachineTag} · ${sm.name}`
        chip.addEventListener('click', () => {
          session.switchTrack(ab.name, 'stateMachine', sm.name)
          state.isPlaying = true
          playToggleBtn.innerHTML = svgIcon('pause')
          populateTrackControls()
          renderRiveDrawer()
        })
        list.appendChild(chip)
      }
      for (const animName of ab.animations) {
        const chip = document.createElement('button')
        chip.className = `rive-chip ${session.activeMode === 'animation' && session.activeTrackName === animName ? 'active' : ''}`
        chip.textContent = `${s.riveAnimationTag} · ${animName}`
        chip.addEventListener('click', () => {
          session.switchTrack(ab.name, 'animation', animName)
          state.isPlaying = true
          playToggleBtn.innerHTML = svgIcon('pause')
          populateTrackControls()
          renderRiveDrawer()
        })
        list.appendChild(chip)
      }
      tracksSec.appendChild(list)
      drawerBody.appendChild(tracksSec)
    }
  }

  if (session.artboards.length > 1) {
    abSelect.classList.remove('hidden')
    abSelect.innerHTML = session.artboards
      .map(
        (ab) =>
          `<option value="${ab.name.replace(/"/g, '&quot;')}" ${ab.name === session.activeArtboard ? 'selected' : ''}>${ab.name}</option>`
      )
      .join('')
  }

  syncCanvasDimensions()
  populateTrackControls()
  renderRiveDrawer()
  fitToViewport()

  // Auto-open Rive interactive panel when State Machine has inputs
  if (session.getInputs().length > 0 && !state.showJson) {
    state.showJson = true
    drawer.classList.remove('hidden')
    togglePanelBtn.classList.add('btn-active')
    requestAnimationFrame(() => fitToViewport())
  }

  abSelect.addEventListener('change', () => {
    const abName = abSelect.value
    const ab = session.artboards.find((a) => a.name === abName)
    if (!ab) return
    if (ab.stateMachines.length > 0) {
      session.switchTrack(ab.name, 'stateMachine', ab.stateMachines[0].name)
    } else if (ab.animations.length > 0) {
      session.switchTrack(ab.name, 'animation', ab.animations[0])
    }
    syncCanvasDimensions()
    populateTrackControls()
    renderRiveDrawer()
    fitToViewport()
  })

  trackSelect.addEventListener('change', () => {
    const [mode, ...rest] = trackSelect.value.split('::')
    const name = rest.join('::')
    if ((mode === 'stateMachine' || mode === 'animation') && name) {
      session.switchTrack(session.activeArtboard, mode, name)
      state.isPlaying = true
      playToggleBtn.innerHTML = svgIcon('pause')
      renderRiveDrawer()
    }
  })

  playToggleBtn.addEventListener('click', togglePlay)
  resetBtn.addEventListener('click', () => {
    if (session.activeMode === 'stateMachine' || session.activeMode === 'animation') {
      session.switchTrack(session.activeArtboard, session.activeMode, session.activeTrackName)
      state.isPlaying = true
      playToggleBtn.innerHTML = svgIcon('pause')
      renderRiveDrawer()
    }
  })

  const setDrawerOpen = (open: boolean) => {
    state.showJson = open
    drawer.classList.toggle('hidden', !open)
    togglePanelBtn.classList.toggle('btn-active', open)
    if (open) renderRiveDrawer()
    requestAnimationFrame(() => fitToViewport())
  }

  togglePanelBtn.addEventListener('click', () => setDrawerOpen(!state.showJson))
  drawerCloseBtn.addEventListener('click', () => setDrawerOpen(false))

  rootEl.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.bg as BgMode | undefined
      if (!mode) return
      state.bgMode = mode
      viewport.className = `stage-viewport bg-${mode}`
      rootEl.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'))
      btn.classList.add('active')
    })
  })

  zoomFitBtn.addEventListener('click', fitToViewport)
  zoom100Btn.addEventListener('click', () => {
    state.zoom = 1
    state.panX = 0
    state.panY = 0
    updateTransform()
  })

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12
      state.zoom = Math.max(0.1, Math.min(8, state.zoom * factor))
      updateTransform()
    },
    { passive: false }
  )

  setThumbBtn?.addEventListener('click', async () => {
    if (!setThumbBtn) return
    setThumbBtn.disabled = true
    const labelSpan = setThumbBtn.querySelector('span')
    if (labelSpan) labelSpan.textContent = strings().settingThumb
    try {
      const dataUrl = canvas.toDataURL('image/png')
      await pixcall.entries.customizeThumb(dataUrl)
      if (state.entryId) {
        await pixcall.storage.set(`auto-thumb-v2:${state.entryId}`, 'manual').catch(() => {})
      }
      showToast(strings().thumbSaved)
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      showToast(`${strings().thumbFailed}: ${detail}`)
    } finally {
      setThumbBtn.disabled = false
      if (labelSpan) labelSpan.textContent = strings().setThumb
    }
  })

  exportGifBtn.addEventListener('click', async () => {
    exportGifBtn.disabled = true
    const labelSpan = exportGifBtn.querySelector('span')
    try {
      const baseName = (state.fileName || session.activeArtboard || 'rive').replace(/\.riv$/i, '')
      let target: Awaited<ReturnType<typeof pickGifExportDirectory>> | null = null
      if (state.inPixcall) {
        target = await pickGifExportDirectory({
          entryId: state.entryId,
          localFilePath: state.localFilePath,
          libraryPath: state.libraryPath,
          locale: state.locale,
        })
        if (target.canceled) return
      }

      if (labelSpan) labelSpan.textContent = strings().exportingGif
      const bg =
        state.bgMode === 'light'
          ? '#f8fafc'
          : state.bgMode === 'dark'
            ? '#1e232d'
            : state.bgMode === 'black'
              ? '#000000'
              : null
      const gif = await exportRiveToGif(buffer, {
        fps: 20,
        maxDimension: 360,
        backgroundColor: bg,
        artboard: session.activeArtboard,
        mode: session.activeMode === 'none' ? undefined : session.activeMode,
        trackName: session.activeTrackName || undefined,
      })

      if (target && !target.canceled) {
        try {
          const savedMode = await saveExportedGif(gif, baseName, target)
          showToast(savedMode === 'library' ? strings().gifSavedToLib : strings().gifDownloaded)
        } catch {
          triggerGifDownload(gif.bytes, `${baseName}.gif`)
          showToast(strings().gifDownloaded)
        }
      } else {
        triggerGifDownload(gif.bytes, `${baseName}.gif`)
        showToast(strings().gifDownloaded)
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      showToast(`${strings().gifFailed}: ${detail}`)
    } finally {
      exportGifBtn.disabled = false
      if (labelSpan) labelSpan.textContent = strings().exportGif
    }
  })

  window.addEventListener('resize', fitToViewport, { passive: true })
  cleanupResize = () => window.removeEventListener('resize', fitToViewport)

  // Auto-generate thumbnail on first open in Pixcall
  if (state.inPixcall && state.entryId) {
    const thumbKey = `auto-thumb-v2:${state.entryId}`
    void (async () => {
      try {
        const done = await pixcall.storage.get(thumbKey)
        if (done) return
        const dataUrl = await renderRiveThumbnailDataUrl(buffer, { maxDimension: 512 })
        await pixcall.entries.customizeThumb(dataUrl)
        await pixcall.storage.set(thumbKey, 'auto').catch(() => {})
      } catch {
        // Silent best-effort
      }
    })()
  }
}

function loadFromBuffer(buffer: ArrayBuffer, fileName: string) {
  state.fileName = fileName
  if (isRiveBuffer(buffer, fileName)) {
    void renderRivePlayer(buffer, fileName).catch((err) => {
      renderError(err instanceof Error ? err.message : String(err))
    })
    return
  }
  state.riveBuffer = null
  const parsed = parseLottieBuffer(buffer, fileName)
  if (parsed.kind === 'plain-json') {
    state.bundle = null
    renderPlainJsonFallback(parsed.formattedJson)
    return
  }
  state.bundle = parsed
  state.activeAnimIndex = 0
  renderPlayer()
}

async function bootstrap() {
  applyTheme()
  renderLoading()

  // Keyboard fallback only when running standalone outside Pixcall
  window.addEventListener('keydown', (e) => {
    if (state.inPixcall) return
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (e.code === 'Space') {
      e.preventDefault()
      togglePlay()
    } else if (e.shiftKey && e.code === 'ArrowLeft') {
      e.preventDefault()
      stepFrame(-1)
    } else if (e.shiftKey && e.code === 'ArrowRight') {
      e.preventDefault()
      stepFrame(1)
    }
  })

  try {
    const context = await Promise.race([
      pixcall.getContext(),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
    ])

    if (!context || !context.current?.masterUrl) {
      state.inPixcall = false
      renderStandaloneDropzone()
      return
    }

    state.inPixcall = true
    state.entryId = context.current.entry?.id ?? null
    state.localFilePath = context.current.localFilePath ?? null
    state.libraryPath = context.library?.path ?? null
    state.locale = context.preferences?.locale ?? state.locale
    state.colorMode = resolveColorMode(context.preferences?.colorMode)
    applyTheme()

    pixcall.preferences.onDidChange((event: PreferenceChangeEvent) => {
      if (event.key === 'locale') {
        state.locale = event.value
        if (state.bundle) renderPlayer()
      } else if (event.key === 'colorMode') {
        state.colorMode = resolveColorMode(event.value)
        applyTheme()
      }
    })

    pixcall.commands.register({
      'lottie.togglePlay': () => togglePlay(),
      'lottie.seekBackward': () => stepFrame(-1),
      'lottie.seekForward': () => stepFrame(1),
    })

    document.body.addEventListener('contextmenu', (event) => {
      if (window.getSelection()?.toString().trim()) return
      event.preventDefault()
      pixcall.menu.openDefaultAt({ x: event.clientX, y: event.clientY })
    })

    const response = await fetch(context.current.masterUrl)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    const buffer = await response.arrayBuffer()
    loadFromBuffer(buffer, context.current.fileName ?? '')
  } catch (err) {
    renderError(err instanceof Error ? err.message : String(err))
  }
}

bootstrap()
