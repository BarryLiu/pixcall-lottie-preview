import pixcall, { type ColorMode, type Entry, type PluginContext } from 'pixcall'
import {
  exportLottieToGif,
  pickGifExportDirectory,
  saveExportedGif,
  triggerGifDownload,
} from './gifExporter'
import { extractLottieMeta, isRiveBuffer, parseLottieBuffer } from './lottieParser'
import { renderFrameToDataUrl } from './thumbnail'
import './style.css'
import './batch.css'

const TRAILING_SLASHES = /\/+$/
const ANIM_EXT_RE = /\.(json|lottie|lot|riv)$/i

type ToolMode = 'thumb' | 'gif'

interface BatchStrings {
  title: string
  subtitleThumb: string
  subtitleGif: string
  tabThumb: string
  tabGif: string
  framePosition: string
  frameStart: string
  frameMid: string
  frameEnd: string
  gifFps: string
  gifSize: string
  gifTarget: string
  gifTargetLib: string
  gifTargetDownload: string
  bgLabel: string
  bgTransparent: string
  bgLight: string
  bgDark: string
  runSelectedThumb: string
  runLibraryThumb: string
  runSelectedGif: string
  stopBtn: string
  stoppedText: (ok: number, skipped: number, failed: number) => string
  skipExistingLabel: string
  badgeAlreadyHasThumb: string
  running: string
  ready: (count: number) => string
  processing: (done: number, total: number, name: string) => string
  finished: (ok: number, skipped: number, failed: number) => string
  statOk: (n: number) => string
  statSkipped: (n: number) => string
  statFailed: (n: number) => string
  badgeThumbDone: string
  badgeGifLibDone: string
  badgeGifDlDone: string
  badgeSkipped: string
  badgeFailed: string
  noEntries: string
}

function getBatchStrings(locale?: string): BatchStrings {
  const isZh = (locale ?? 'zh-CN').toLowerCase().startsWith('zh')
  if (isZh) {
    return {
      title: 'Lottie / Rive 封面与 GIF 动图工具',
      subtitleThumb: '自动识别 Lottie（.json / .lottie / .lot）与 Rive（.riv），跳过普通 JSON，渲染为清晰的列表静态封面',
      subtitleGif: '高阶功能：将 Lottie / Rive 批量转换为循环播放的动态 GIF（导入同目录后可直接在 Pixcall 网格中循环播放）',
      tabThumb: '生成静态封面',
      tabGif: '导出动态 GIF（高阶）',
      framePosition: '截取帧位置',
      frameStart: '开头 (10%)',
      frameMid: '中间 (45%)',
      frameEnd: '靠后 (75%)',
      gifFps: '帧率',
      gifSize: '最大尺寸',
      gifTarget: '导出位置',
      gifTargetLib: '导入到同文件夹',
      gifTargetDownload: '下载到本地',
      bgLabel: '背景',
      bgTransparent: '透明背景',
      bgLight: '浅色背景',
      bgDark: '深色背景',
      runSelectedThumb: '生成选中项封面',
      runLibraryThumb: '扫描全库生成封面',
      runSelectedGif: '批量导出选中项 GIF',
      stopBtn: '停止',
      stoppedText: (ok, skipped, failed) =>
        `已停止：已完成 ${ok} 个，跳过 ${skipped} 个，失败 ${failed} 个`,
      skipExistingLabel: '跳过已有封面（仅补全缺失）',
      badgeAlreadyHasThumb: '已有封面，已跳过',
      running: '处理中…',
      ready: (count) => `已加载 ${count} 个候选文件`,
      processing: (done, total, name) => `正在处理 (${done}/${total})：${name}`,
      finished: (ok, skipped, failed) =>
        `处理完成：成功 ${ok} 个，跳过 ${skipped} 个非 Lottie 文件，失败 ${failed} 个`,
      statOk: (n) => `成功 ${n}`,
      statSkipped: (n) => `跳过 ${n}`,
      statFailed: (n) => `失败 ${n}`,
      badgeThumbDone: '封面已更新',
      badgeGifLibDone: 'GIF 已导入同目录',
      badgeGifDlDone: 'GIF 已下载',
      badgeSkipped: '非 Lottie，已跳过',
      badgeFailed: '处理失败',
      noEntries: '当前没有找到可处理的 .json / .lottie / .lot / .riv 文件',
    }
  }
  return {
      title: 'Lottie / Rive Thumbnails & GIF Tools',
      subtitleThumb: 'Detects Lottie & Rive files, skips plain JSON, and writes crisp static thumbnails to Pixcall',
      subtitleGif: 'Advanced: Batch convert Lottie & Rive animations into looping animated GIFs for native grid playback',
    tabThumb: 'Static Thumbnails',
    tabGif: 'Export Animated GIF',
    framePosition: 'Capture Frame',
    frameStart: 'Early (10%)',
    frameMid: 'Middle (45%)',
    frameEnd: 'Late (75%)',
    gifFps: 'FPS',
    gifSize: 'Max Size',
    gifTarget: 'Output',
    gifTargetLib: 'Add to Same Folder',
    gifTargetDownload: 'Download',
    bgLabel: 'Background',
    bgTransparent: 'Transparent',
    bgLight: 'Light',
    bgDark: 'Dark',
    runSelectedThumb: 'Update Selected',
    runLibraryThumb: 'Scan Entire Library',
    runSelectedGif: 'Export Selected GIFs',
    stopBtn: 'Stop',
    stoppedText: (ok, skipped, failed) =>
      `Stopped: ${ok} done, ${skipped} skipped, ${failed} failed`,
    skipExistingLabel: 'Skip existing thumbnails',
    badgeAlreadyHasThumb: 'Already has thumbnail',
    running: 'Processing…',
    ready: (count) => `Loaded ${count} candidate file(s)`,
    processing: (done, total, name) => `Processing (${done}/${total}): ${name}`,
    finished: (ok, skipped, failed) =>
      `Done: ${ok} succeeded, ${skipped} skipped (non-Lottie), ${failed} failed`,
    statOk: (n) => `Done ${n}`,
    statSkipped: (n) => `Skipped ${n}`,
    statFailed: (n) => `Failed ${n}`,
    badgeThumbDone: 'Thumbnail Updated',
    badgeGifLibDone: 'GIF Added to Folder',
    badgeGifDlDone: 'GIF Downloaded',
    badgeSkipped: 'Not Lottie',
    badgeFailed: 'Failed',
    noEntries: 'No .json / .lottie / .lot / .riv files found',
  }
}

function resolveColorMode(mode?: ColorMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark'
  if (mode === 'light') return 'light'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function isCandidateEntry(entry: Entry): boolean {
  return (
    ANIM_EXT_RE.test(entry.name) ||
    entry.contentType === 'application/json' ||
    entry.contentType === 'application/vnd.lottie+json' ||
    entry.contentType === 'application/x-lottie' ||
    entry.contentType === 'application/zip+dotlottie' ||
    entry.contentType === 'application/x-rive' ||
    entry.contentType === 'application/vnd.rive'
  )
}

async function fetchSelectedEntries(context: PluginContext | null): Promise<Entry[]> {
  if (!context) return []

  // Prefer listSelected() so large/exclusion selections (e.g. Cmd+A on 900+ files) are resolved in full
  try {
    const out: Entry[] = []
    let cursor: string | undefined
    do {
      const page = await pixcall.entries.listSelected<Entry>({ limit: 200, cursor })
      out.push(...page.entries)
      cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
    } while (cursor)
    if (out.length > 0) {
      return out.filter(isCandidateEntry)
    }
  } catch {
    // Fallback to invocation selection entryIds below
  }

  const ids = context.invocation?.selection?.entryIds
  if (ids && ids.length > 0) {
    const out: Entry[] = []
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = await pixcall.entries.getByIds<Entry>(ids.slice(i, i + 100))
      out.push(...chunk)
    }
    return out.filter(isCandidateEntry)
  }

  return []
}

async function fetchAllLibraryCandidates(): Promise<Entry[]> {
  const out: Entry[] = []
  let cursor: string | undefined
  do {
    const page = await pixcall.entries.list<Entry>({ limit: 200, cursor })
    for (const entry of page.entries) {
      if (isCandidateEntry(entry)) {
        out.push(entry)
      }
    }
    cursor = page.hasMore ? (page.nextCursor ?? undefined) : undefined
  } while (cursor)
  return out
}

async function updateEntryThumbnail(entryId: string, dataUrl: string): Promise<void> {
  await pixcall.request('library.entries.customizeThumb', {
    entryId,
    dataUrl,
  })
}

async function main() {
  const root = document.getElementById('batch-app') as HTMLDivElement
  const context = await Promise.race([
    pixcall.getContext().catch(() => null),
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
  ])
  const locale = context?.preferences?.locale ?? navigator.language ?? 'zh-CN'
  const s = getBatchStrings(locale)
  document.documentElement.dataset.colorMode = resolveColorMode(context?.preferences?.colorMode)

  if (context) {
    pixcall.preferences.onDidChange((event) => {
      if (event.key === 'colorMode') {
        document.documentElement.dataset.colorMode = resolveColorMode(event.value)
      }
    })
  }

  let mode: ToolMode = 'thumb'

  root.innerHTML = `
    <div class="batch-shell">
      <div class="batch-header">
        <div class="batch-title-block">
          <h1>${s.title}</h1>
          <p id="batch-subtitle">${s.subtitleThumb}</p>
        </div>
        <div class="batch-tabs">
          <button class="tab-btn active" id="tab-thumb">${s.tabThumb}</button>
          <button class="tab-btn" id="tab-gif">${s.tabGif}</button>
        </div>
      </div>

      <div class="batch-toolbar">
        <div class="batch-options">
          <label class="option-label" id="opt-frame-wrap">
            <span>${s.framePosition}</span>
            <select class="select-control" id="frame-ratio-select">
              <option value="0.1">${s.frameStart}</option>
              <option value="0.45" selected>${s.frameMid}</option>
              <option value="0.75">${s.frameEnd}</option>
            </select>
          </label>

          <label class="option-label hidden" id="opt-fps-wrap">
            <span>${s.gifFps}</span>
            <select class="select-control" id="gif-fps-select">
              <option value="15">15 fps</option>
              <option value="20" selected>20 fps</option>
              <option value="30">30 fps</option>
            </select>
          </label>

          <label class="option-label hidden" id="opt-size-wrap">
            <span>${s.gifSize}</span>
            <select class="select-control" id="gif-size-select">
              <option value="240">240 px</option>
              <option value="360" selected>360 px</option>
              <option value="480">480 px</option>
            </select>
          </label>

          <label class="option-label">
            <span>${s.bgLabel}</span>
            <select class="select-control" id="bg-color-select">
              <option value="" selected>${s.bgTransparent}</option>
              <option value="#f8fafc">${s.bgLight}</option>
              <option value="#1e232d">${s.bgDark}</option>
            </select>
          </label>

          <label class="option-label" id="opt-skip-wrap" style="cursor:pointer;">
            <input type="checkbox" id="skip-existing-checkbox" checked />
            <span>${s.skipExistingLabel}</span>
          </label>
        </div>

        <div class="batch-actions">
          <button class="btn btn-pill" id="run-selected-btn">${s.runSelectedThumb}</button>
          <button class="btn btn-primary" id="run-library-btn">${s.runLibraryThumb}</button>
          <button class="btn btn-primary hidden" id="run-gif-btn">${s.runSelectedGif}</button>
          <button class="btn btn-pill hidden" id="stop-batch-btn">${s.stopBtn}</button>
        </div>
      </div>

      <div class="progress-card">
        <div class="progress-top">
          <span id="status-text">${s.ready(0)}</span>
          <span id="percent-text">0%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="progress-fill"></div>
        </div>
        <div class="stats-row">
          <span class="stat-ok" id="stat-ok">${s.statOk(0)}</span>
          <span id="stat-skipped">${s.statSkipped(0)}</span>
          <span class="stat-err" id="stat-failed">${s.statFailed(0)}</span>
        </div>
      </div>

      <div class="result-grid" id="result-grid"></div>
    </div>
  `

  const subtitleEl = document.getElementById('batch-subtitle') as HTMLParagraphElement
  const tabThumb = document.getElementById('tab-thumb') as HTMLButtonElement
  const tabGif = document.getElementById('tab-gif') as HTMLButtonElement
  const optFrameWrap = document.getElementById('opt-frame-wrap') as HTMLLabelElement
  const optFpsWrap = document.getElementById('opt-fps-wrap') as HTMLLabelElement
  const optSizeWrap = document.getElementById('opt-size-wrap') as HTMLLabelElement
  const optSkipWrap = document.getElementById('opt-skip-wrap') as HTMLLabelElement

  const frameSelect = document.getElementById('frame-ratio-select') as HTMLSelectElement
  const fpsSelect = document.getElementById('gif-fps-select') as HTMLSelectElement
  const sizeSelect = document.getElementById('gif-size-select') as HTMLSelectElement
  const bgSelect = document.getElementById('bg-color-select') as HTMLSelectElement
  const skipExistingCb = document.getElementById('skip-existing-checkbox') as HTMLInputElement

  const runSelectedBtn = document.getElementById('run-selected-btn') as HTMLButtonElement
  const runLibraryBtn = document.getElementById('run-library-btn') as HTMLButtonElement
  const runGifBtn = document.getElementById('run-gif-btn') as HTMLButtonElement
  const stopBatchBtn = document.getElementById('stop-batch-btn') as HTMLButtonElement

  const statusText = document.getElementById('status-text') as HTMLSpanElement
  const percentText = document.getElementById('percent-text') as HTMLSpanElement
  const progressFill = document.getElementById('progress-fill') as HTMLDivElement
  const statOk = document.getElementById('stat-ok') as HTMLSpanElement
  const statSkipped = document.getElementById('stat-skipped') as HTMLSpanElement
  const statFailed = document.getElementById('stat-failed') as HTMLSpanElement
  const resultGrid = document.getElementById('result-grid') as HTMLDivElement

  const fileServer = context?.library.fileServer?.replace(TRAILING_SLASHES, '')
  let busy = false
  let cancelRequested = false

  const switchMode = (next: ToolMode) => {
    if (busy) return
    mode = next
    const isThumb = mode === 'thumb'
    tabThumb.classList.toggle('active', isThumb)
    tabGif.classList.toggle('active', !isThumb)
    subtitleEl.textContent = isThumb ? s.subtitleThumb : s.subtitleGif
    optFrameWrap.classList.toggle('hidden', !isThumb)
    optSkipWrap.classList.toggle('hidden', !isThumb)
    optFpsWrap.classList.toggle('hidden', isThumb)
    optSizeWrap.classList.toggle('hidden', isThumb)
    runSelectedBtn.classList.toggle('hidden', !isThumb)
    runLibraryBtn.classList.toggle('hidden', !isThumb)
    runGifBtn.classList.toggle('hidden', isThumb)
  }

  tabThumb.addEventListener('click', () => switchMode('thumb'))
  tabGif.addEventListener('click', () => switchMode('gif'))

  stopBatchBtn.addEventListener('click', () => {
    cancelRequested = true
    stopBatchBtn.disabled = true
  })

  const setBusy = (next: boolean) => {
    busy = next
    if (!next) cancelRequested = false
    runSelectedBtn.disabled = next
    runLibraryBtn.disabled = next
    runGifBtn.disabled = next
    stopBatchBtn.classList.toggle('hidden', !next)
    stopBatchBtn.disabled = false
    tabThumb.disabled = next
    tabGif.disabled = next
    frameSelect.disabled = next
    fpsSelect.disabled = next
    sizeSelect.disabled = next
    bgSelect.disabled = next
    skipExistingCb.disabled = next
  }

  const MAX_VISIBLE_CARDS = 48

  const addResultCard = (
    name: string,
    kind: 'ok' | 'skipped' | 'err',
    label: string,
    thumbDataUrl?: string
  ) => {
    const card = document.createElement('div')
    card.className = 'result-card'

    const thumb = document.createElement('div')
    thumb.className = 'result-thumb'
    if (thumbDataUrl) {
      const img = document.createElement('img')
      img.src = thumbDataUrl
      img.alt = name
      thumb.appendChild(img)
    } else {
      thumb.textContent = kind === 'skipped' ? 'SKIP' : '!'
    }

    const nameEl = document.createElement('div')
    nameEl.className = 'result-name'
    nameEl.title = name
    nameEl.textContent = name

    const stEl = document.createElement('div')
    stEl.className = `result-status ${kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : ''}`
    stEl.textContent = label

    card.append(thumb, nameEl, stEl)
    resultGrid.prepend(card)
    while (resultGrid.children.length > MAX_VISIBLE_CARDS) {
      resultGrid.lastElementChild?.remove()
    }
  }

  const runThumbBatch = async (entries: Entry[]) => {
    if (busy) return
    setBusy(true)
    resultGrid.innerHTML = ''
    let ok = 0
    let skipped = 0
    let failed = 0

    const updateCounters = (done: number, total: number, currentName?: string) => {
      const pct = total > 0 ? Math.round((done / total) * 100) : 100
      progressFill.style.width = `${pct}%`
      percentText.textContent = `${pct}%`
      statOk.textContent = s.statOk(ok)
      statSkipped.textContent = s.statSkipped(skipped)
      statFailed.textContent = s.statFailed(failed)
      if (currentName) {
        statusText.textContent = s.processing(done, total, currentName)
      }
    }

    if (!fileServer || entries.length === 0) {
      statusText.textContent = s.noEntries
      updateCounters(0, 0)
      setBusy(false)
      return
    }

    const ratio = Number(frameSelect.value) || 0.45
    const backgroundColor = bgSelect.value || null
    const skipExisting = skipExistingCb.checked

    for (let i = 0; i < entries.length; i++) {
      if (cancelRequested) {
        updateCounters(i, entries.length)
        statusText.textContent = s.stoppedText(ok, skipped, failed)
        setBusy(false)
        return
      }
      const entry = entries[i]
      updateCounters(i, entries.length, entry.name)
      try {
        if (skipExisting) {
          const isRivFile = /\.riv$/i.test(entry.name)
          if (isRivFile && entry.hasThumb) {
            skipped++
            continue
          }
          const recorded = await pixcall.storage.get(`auto-thumb-v2:${entry.id}`).catch(() => null)
          if (recorded) {
            skipped++
            continue
          }
        }

        const masterUrl = `${fileServer}/masters/${encodeURIComponent(entry.id)}`
        const resp = await fetch(masterUrl)
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
        const buffer = await resp.arrayBuffer()
        let dataUrl: string
        if (isRiveBuffer(buffer, entry.name)) {
          const { renderRiveThumbnailDataUrl } = await import('./riveRuntime')
          dataUrl = await renderRiveThumbnailDataUrl(buffer, {
            maxDimension: 512,
            backgroundColor,
          })
        } else {
          const parsed = parseLottieBuffer(buffer, entry.name)
          if (parsed.kind === 'plain-json') {
            skipped++
            addResultCard(entry.name, 'skipped', s.badgeSkipped)
            continue
          }
          const item = parsed.animations[0]
          const meta = extractLottieMeta(item.data)
          const targetFrame = Math.round(meta.totalFrames * ratio)
          dataUrl = await renderFrameToDataUrl(item.data, targetFrame, {
            maxDimension: 512,
            backgroundColor,
            autoFallbackIfBlank: true,
          })
        }
        await updateEntryThumbnail(entry.id, dataUrl)
        await pixcall.storage.set(`auto-thumb-v2:${entry.id}`, 'batch').catch(() => {})
        ok++
        addResultCard(entry.name, 'ok', s.badgeThumbDone, dataUrl)
      } catch (err) {
        failed++
        addResultCard(entry.name, 'err', err instanceof Error ? err.message : s.badgeFailed)
      }
    }

    updateCounters(entries.length, entries.length)
    statusText.textContent = s.finished(ok, skipped, failed)
    setBusy(false)
  }

  const runGifBatch = async (entries: Entry[]) => {
    if (busy) return
    if (!fileServer || entries.length === 0) {
      statusText.textContent = s.noEntries
      return
    }

    setBusy(true)
    try {
      const firstEntry = entries[0]
      const target = await pickGifExportDirectory({
        entryId: firstEntry?.id,
        libraryPath: context?.library?.path,
        locale,
      })
      if (target.canceled) {
        setBusy(false)
        return
      }

      resultGrid.innerHTML = ''
      let ok = 0
      let skipped = 0
      let failed = 0

      const updateCounters = (done: number, total: number, currentName?: string) => {
        const pct = total > 0 ? Math.round((done / total) * 100) : 100
        progressFill.style.width = `${pct}%`
        percentText.textContent = `${pct}%`
        statOk.textContent = s.statOk(ok)
        statSkipped.textContent = s.statSkipped(skipped)
        statFailed.textContent = s.statFailed(failed)
        if (currentName) {
          statusText.textContent = s.processing(done, total, currentName)
        }
      }

      const fps = Number(fpsSelect.value) || 20
      const maxDimension = Number(sizeSelect.value) || 360
      const backgroundColor = bgSelect.value || null

      for (let i = 0; i < entries.length; i++) {
        if (cancelRequested) {
          updateCounters(i, entries.length)
          statusText.textContent = s.stoppedText(ok, skipped, failed)
          return
        }
        const entry = entries[i]
        updateCounters(i, entries.length, entry.name)
        try {
          const masterUrl = `${fileServer}/masters/${encodeURIComponent(entry.id)}`
          const resp = await fetch(masterUrl)
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
          const buffer = await resp.arrayBuffer()
          let gif
          if (isRiveBuffer(buffer, entry.name)) {
            const { exportRiveToGif } = await import('./riveRuntime')
            gif = await exportRiveToGif(buffer, {
              fps,
              maxDimension,
              backgroundColor,
            })
          } else {
            const parsed = parseLottieBuffer(buffer, entry.name)
            if (parsed.kind === 'plain-json') {
              skipped++
              addResultCard(entry.name, 'skipped', s.badgeSkipped)
              continue
            }
            const item = parsed.animations[0]
            gif = await exportLottieToGif(item.data, {
              fps,
              maxDimension,
              backgroundColor,
            })
          }
          const baseName = entry.name.replace(/\.(json|lottie|lot|riv)$/i, '')
          let savedMode: 'library' | 'download' = 'download'
          try {
            savedMode = await saveExportedGif(gif, baseName, target)
          } catch {
            triggerGifDownload(gif.bytes, `${baseName}.gif`)
            savedMode = 'download'
          }
          ok++
          addResultCard(
            `${baseName}.gif`,
            'ok',
            savedMode === 'library' ? s.badgeGifLibDone : s.badgeGifDlDone,
            gif.dataUrl
          )
        } catch (err) {
          failed++
          addResultCard(entry.name, 'err', err instanceof Error ? err.message : s.badgeFailed)
        }
      }

      updateCounters(entries.length, entries.length)
      statusText.textContent = s.finished(ok, skipped, failed)
    } finally {
      setBusy(false)
    }
  }

  runSelectedBtn.addEventListener('click', async () => {
    const selected = await fetchSelectedEntries(context)
    await runThumbBatch(selected)
  })

  runLibraryBtn.addEventListener('click', async () => {
    statusText.textContent = s.running
    const all = await fetchAllLibraryCandidates()
    await runThumbBatch(all)
  })

  runGifBtn.addEventListener('click', async () => {
    const selected = await fetchSelectedEntries(context)
    await runGifBatch(selected)
  })

  // Load count without auto-overwriting immediately so user can pick Thumb or GIF mode
  if (context) {
    const initialSelected = await fetchSelectedEntries(context)
    statusText.textContent =
      initialSelected.length > 0 ? s.ready(initialSelected.length) : s.noEntries
  } else {
    statusText.textContent = s.noEntries
  }
}

void main()
