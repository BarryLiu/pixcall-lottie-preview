import lottie, { type AnimationItem } from 'lottie-web'
import pixcall, { type ColorMode, type PreferenceChangeEvent } from 'pixcall'
import {
  exportLottieToGif,
  pickGifExportDirectory,
  saveExportedGif,
  triggerGifDownload,
} from './gifExporter'
import { extractLottieMeta, isRiveBuffer, parseLottieBuffer, type ParsedLottieItem } from './lottieParser'
import { renderFrameToDataUrl } from './thumbnail'
import './inspector.css'

type BgMode = 'checker' | 'light' | 'dark'

const AUTO_PLAY_KEY = 'inspector.autoPlay'
const BG_MODE_KEY = 'inspector.bgMode'

interface InspStrings {
  animated: string
  staticMode: string
  notLottie: string
  loading: string
  exportGif: string
  exporting: string
  gifSaved: string
  gifDownloaded: string
  gifFailed: string
  play: string
  pause: string
}

function getInspStrings(locale?: string): InspStrings {
  const isZh = (locale ?? 'zh-CN').toLowerCase().startsWith('zh')
  if (isZh) {
    return {
      animated: '动态',
      staticMode: '静态',
      notLottie: '非 Lottie / Rive 动效文件',
      loading: '加载动效中…',
      exportGif: 'GIF',
      exporting: '…',
      gifSaved: '已导出 GIF',
      gifDownloaded: '已下载 GIF',
      gifFailed: '导出失败',
      play: '播放',
      pause: '暂停',
    }
  }
  return {
    animated: 'Loop',
    staticMode: 'Static',
    notLottie: 'Not a Lottie / Rive file',
    loading: 'Loading animation…',
    exportGif: 'Export GIF',
    exporting: 'Exporting…',
    gifSaved: 'Saved animated GIF to chosen folder',
    gifDownloaded: 'Downloaded animated GIF',
    gifFailed: 'GIF export failed',
    play: 'Play',
    pause: 'Pause',
  }
}

function resolveColorMode(mode?: ColorMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark'
  if (mode === 'light') return 'light'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

async function main() {
  const root = document.getElementById('inspector-app') as HTMLDivElement
  const context = await Promise.race([
    pixcall.getContext().catch(() => null),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
  ])

  const locale = context?.preferences?.locale ?? navigator.language ?? 'zh-CN'
  const s = getInspStrings(locale)
  document.documentElement.dataset.colorMode = resolveColorMode(context?.preferences?.colorMode)

  if (context) {
    pixcall.preferences.onDidChange((event: PreferenceChangeEvent) => {
      if (event.key === 'colorMode') {
        document.documentElement.dataset.colorMode = resolveColorMode(event.value)
      }
    })
  }

  const assetUrl = context?.current?.originalUrl ?? context?.current?.masterUrl
  if (!assetUrl) {
    root.innerHTML = `<div class="insp-empty">${s.notLottie}</div>`
    return
  }

  root.innerHTML = `<div class="insp-empty">${s.loading}</div>`

  let buffer: ArrayBuffer
  try {
    const resp = await fetch(assetUrl)
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    buffer = await resp.arrayBuffer()
  } catch {
    root.innerHTML = `<div class="insp-empty">${s.notLottie}</div>`
    return
  }

  let autoPlay = true
  let bgMode: BgMode = 'checker'
  try {
    const savedPlay = await pixcall.storage.get(AUTO_PLAY_KEY)
    if (savedPlay === 'false') autoPlay = false
    const savedBg = await pixcall.storage.get(BG_MODE_KEY)
    if (savedBg === 'checker' || savedBg === 'light' || savedBg === 'dark') {
      bgMode = savedBg
    }
  } catch {
    // Ignore storage read failure
  }

  if (isRiveBuffer(buffer, context?.current?.fileName ?? '')) {
    try {
      const { mountRiveCanvas, exportRiveToGif, renderRiveThumbnailDataUrl } = await import('./riveRuntime')
      root.innerHTML = `
        <div class="insp-wrap">
          <div class="insp-header">
            <div class="mode-switch" role="group">
              <button class="mode-btn ${autoPlay ? 'active' : ''}" id="mode-anim-btn">${s.animated}</button>
              <button class="mode-btn ${!autoPlay ? 'active' : ''}" id="mode-static-btn">${s.staticMode}</button>
            </div>
            <div class="insp-right-tools">
              <div class="bg-swatches">
                <button class="swatch swatch-checker ${bgMode === 'checker' ? 'active' : ''}" data-bg="checker"></button>
                <button class="swatch swatch-light ${bgMode === 'light' ? 'active' : ''}" data-bg="light"></button>
                <button class="swatch swatch-dark ${bgMode === 'dark' ? 'active' : ''}" data-bg="dark"></button>
              </div>
              <button class="insp-btn" id="insp-gif-btn" title="Export GIF">${s.exportGif}</button>
            </div>
          </div>

          <div class="insp-stage bg-${bgMode}" id="insp-stage" title="${autoPlay ? s.pause : s.play}">
            <div class="insp-lottie-box" id="insp-lottie">
              <canvas id="insp-rive-canvas" width="220" height="220"></canvas>
            </div>
            <div class="insp-meta-pill" id="insp-rive-meta">Rive</div>
            <div class="insp-toast" id="insp-toast"></div>
          </div>
        </div>
      `

      const stage = document.getElementById('insp-stage') as HTMLDivElement
      const canvas = document.getElementById('insp-rive-canvas') as HTMLCanvasElement
      const metaPill = document.getElementById('insp-rive-meta') as HTMLDivElement
      const modeAnimBtn = document.getElementById('mode-anim-btn') as HTMLButtonElement
      const modeStaticBtn = document.getElementById('mode-static-btn') as HTMLButtonElement
      const gifBtn = document.getElementById('insp-gif-btn') as HTMLButtonElement
      const toastEl = document.getElementById('insp-toast') as HTMLDivElement

      const session = await mountRiveCanvas({
        canvas,
        buffer,
        autoplay: true,
      })
      session.rive.resizeDrawingSurfaceToCanvas()
      metaPill.textContent = `Rive · ${session.width}×${session.height}`

      let isPlaying = autoPlay
      if (!autoPlay) {
        window.setTimeout(() => {
          session.rive.pause()
        }, 250)
      }

      const applyMode = (playLoop: boolean) => {
        autoPlay = playLoop
        isPlaying = playLoop
        modeAnimBtn.classList.toggle('active', playLoop)
        modeStaticBtn.classList.toggle('active', !playLoop)
        stage.title = playLoop ? s.pause : s.play
        if (playLoop) session.rive.play()
        else session.rive.pause()
        void pixcall.storage.set(AUTO_PLAY_KEY, String(playLoop)).catch(() => {})
      }

      modeAnimBtn.addEventListener('click', () => applyMode(true))
      modeStaticBtn.addEventListener('click', () => applyMode(false))

      stage.addEventListener('click', () => {
        if (isPlaying) {
          session.rive.pause()
          isPlaying = false
          stage.title = s.play
        } else {
          session.rive.play()
          isPlaying = true
          stage.title = s.pause
        }
      })

      root.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextBg = btn.dataset.bg as BgMode | undefined
          if (!nextBg) return
          bgMode = nextBg
          stage.className = `insp-stage bg-${nextBg}`
          root.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'))
          btn.classList.add('active')
          void pixcall.storage.set(BG_MODE_KEY, nextBg).catch(() => {})
        })
      })

      gifBtn.addEventListener('click', async () => {
        gifBtn.disabled = true
        toastEl.textContent = ''
        try {
          const baseName = (context?.current?.fileName ?? session.activeArtboard ?? 'rive').replace(/\.riv$/i, '')
          const target = await pickGifExportDirectory({
            entryId: context?.current?.entry?.id,
            localFilePath: context?.current?.localFilePath,
            libraryPath: context?.library?.path,
            locale,
          })
          if (target.canceled) return
          gifBtn.textContent = s.exporting
          const bg = bgMode === 'light' ? '#f8fafc' : bgMode === 'dark' ? '#1e232d' : null
          const gif = await exportRiveToGif(buffer, {
            fps: 20,
            maxDimension: 360,
            backgroundColor: bg,
          })
          try {
            const savedMode = await saveExportedGif(gif, baseName, target)
            toastEl.textContent = savedMode === 'library' ? s.gifSaved : s.gifDownloaded
          } catch {
            triggerGifDownload(gif.bytes, `${baseName}.gif`)
            toastEl.textContent = s.gifDownloaded
          }
        } catch (err) {
          toastEl.textContent = `${s.gifFailed}: ${err instanceof Error ? err.message : String(err)}`
        } finally {
          gifBtn.disabled = false
          gifBtn.textContent = s.exportGif
        }
      })

      const entryId = context?.current?.entry?.id
      if (entryId) {
        const thumbKey = `auto-thumb-v2:${entryId}`
        void (async () => {
          try {
            const done = await pixcall.storage.get(thumbKey)
            if (done) return
            const dataUrl = await renderRiveThumbnailDataUrl(buffer, { maxDimension: 512 })
            await pixcall.entries.customizeThumb(dataUrl)
            await pixcall.storage.set(thumbKey, 'inspector').catch(() => {})
          } catch {
            // Silent best-effort
          }
        })()
      }
      return
    } catch {
      root.innerHTML = `<div class="insp-empty">${s.notLottie}</div>`
      return
    }
  }

  let item: ParsedLottieItem
  try {
    const parsed = parseLottieBuffer(buffer, context?.current?.fileName ?? '')
    if (parsed.kind === 'plain-json') {
      root.innerHTML = `<div class="insp-empty">${s.notLottie}</div>`
      return
    }
    item = parsed.animations[0]
  } catch {
    root.innerHTML = `<div class="insp-empty">${s.notLottie}</div>`
    return
  }

  const meta = extractLottieMeta(item.data)
  const staticFrame = Math.round(meta.totalFrames * 0.45)

  root.innerHTML = `
    <div class="insp-wrap">
      <div class="insp-header">
        <div class="mode-switch" role="group">
          <button class="mode-btn ${autoPlay ? 'active' : ''}" id="mode-anim-btn">${s.animated}</button>
          <button class="mode-btn ${!autoPlay ? 'active' : ''}" id="mode-static-btn">${s.staticMode}</button>
        </div>
        <div class="insp-right-tools">
          <div class="bg-swatches">
            <button class="swatch swatch-checker ${bgMode === 'checker' ? 'active' : ''}" data-bg="checker"></button>
            <button class="swatch swatch-light ${bgMode === 'light' ? 'active' : ''}" data-bg="light"></button>
            <button class="swatch swatch-dark ${bgMode === 'dark' ? 'active' : ''}" data-bg="dark"></button>
          </div>
          <button class="insp-btn" id="insp-gif-btn" title="Export GIF">${s.exportGif}</button>
        </div>
      </div>

      <div class="insp-stage bg-${bgMode}" id="insp-stage" title="${autoPlay ? s.pause : s.play}">
        <div class="insp-lottie-box" id="insp-lottie"></div>
        <div class="insp-meta-pill">${meta.width}×${meta.height} · ${meta.fps}fps</div>
        <div class="insp-toast" id="insp-toast"></div>
      </div>
    </div>
  `

  const stage = document.getElementById('insp-stage') as HTMLDivElement
  const lottieBox = document.getElementById('insp-lottie') as HTMLDivElement
  const modeAnimBtn = document.getElementById('mode-anim-btn') as HTMLButtonElement
  const modeStaticBtn = document.getElementById('mode-static-btn') as HTMLButtonElement
  const gifBtn = document.getElementById('insp-gif-btn') as HTMLButtonElement
  const toastEl = document.getElementById('insp-toast') as HTMLDivElement

  const anim: AnimationItem = lottie.loadAnimation({
    container: lottieBox,
    renderer: 'svg',
    loop: true,
    autoplay: autoPlay,
    animationData: structuredClone(item.data),
    rendererSettings: {
      preserveAspectRatio: 'xMidYMid meet',
    },
  })

  if (!autoPlay) {
    anim.goToAndStop(staticFrame, true)
  }

  let isPlaying = autoPlay

  const applyMode = (playLoop: boolean) => {
    autoPlay = playLoop
    isPlaying = playLoop
    modeAnimBtn.classList.toggle('active', playLoop)
    modeStaticBtn.classList.toggle('active', !playLoop)
    stage.title = playLoop ? s.pause : s.play
    if (playLoop) {
      anim.play()
    } else {
      anim.goToAndStop(staticFrame, true)
    }
    void pixcall.storage.set(AUTO_PLAY_KEY, String(playLoop)).catch(() => {})
  }

  modeAnimBtn.addEventListener('click', () => applyMode(true))
  modeStaticBtn.addEventListener('click', () => applyMode(false))

  stage.addEventListener('click', () => {
    if (isPlaying) {
      anim.pause()
      isPlaying = false
      stage.title = s.play
    } else {
      anim.play()
      isPlaying = true
      stage.title = s.pause
    }
  })

  root.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBg = btn.dataset.bg as BgMode | undefined
      if (!nextBg) return
      bgMode = nextBg
      stage.className = `insp-stage bg-${nextBg}`
      root.querySelectorAll('.swatch').forEach((el) => el.classList.remove('active'))
      btn.classList.add('active')
      void pixcall.storage.set(BG_MODE_KEY, nextBg).catch(() => {})
    })
  })

  gifBtn.addEventListener('click', async () => {
    gifBtn.disabled = true
    toastEl.textContent = ''
    try {
      const baseName = (context?.current?.fileName ?? item.name).replace(/\.(json|lottie|lot)$/i, '')
      const target = await pickGifExportDirectory({
        entryId: context?.current?.entry?.id,
        localFilePath: context?.current?.localFilePath,
        libraryPath: context?.library?.path,
        locale,
      })
      if (target.canceled) {
        return
      }

      gifBtn.textContent = s.exporting
      const bg = bgMode === 'light' ? '#f8fafc' : bgMode === 'dark' ? '#1e232d' : null
      const gif = await exportLottieToGif(item.data, {
        fps: 20,
        maxDimension: 360,
        backgroundColor: bg,
      })

      try {
        const savedMode = await saveExportedGif(gif, baseName, target)
        toastEl.textContent = savedMode === 'library' ? s.gifSaved : s.gifDownloaded
      } catch {
        triggerGifDownload(gif.bytes, `${baseName}.gif`)
        toastEl.textContent = s.gifDownloaded
      }
    } catch (err) {
      toastEl.textContent = `${s.gifFailed}: ${err instanceof Error ? err.message : String(err)}`
    } finally {
      gifBtn.disabled = false
      gifBtn.textContent = s.exportGif
    }
  })

  // Auto-generate static grid cover on first selection if not already updated
  const entryId = context?.current?.entry?.id
  if (entryId) {
    const thumbKey = `auto-thumb-v2:${entryId}`
    void (async () => {
      try {
        const done = await pixcall.storage.get(thumbKey)
        if (done) return
        const dataUrl = await renderFrameToDataUrl(item.data, staticFrame, {
          maxDimension: 512,
          autoFallbackIfBlank: true,
        })
        await pixcall.entries.customizeThumb(dataUrl)
        await pixcall.storage.set(thumbKey, 'inspector').catch(() => {})
      } catch {
        // Silent best-effort
      }
    })()
  }
}

void main()
