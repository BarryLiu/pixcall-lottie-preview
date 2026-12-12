import pixcall, { type ColorMode, type Entry, type PluginContext } from 'pixcall'
import { extractLottieMeta, parseLottieBuffer } from './lottieParser'
import { renderFrameToDataUrl } from './thumbnail'
import './style.css'
import './batch.css'

const TRAILING_SLASHES = /\/+$/
const LOTTIE_EXT_RE = /\.(json|lottie|lot)$/i

interface BatchStrings {
  title: string
  subtitle: string
  framePosition: string
  frameStart: string
  frameMid: string
  frameEnd: string
  bgLabel: string
  bgTransparent: string
  bgLight: string
  bgDark: string
  runSelected: string
  runLibrary: string
  running: string
  ready: (count: number) => string
  processing: (done: number, total: number, name: string) => string
  finished: (ok: number, skipped: number, failed: number) => string
  statOk: (n: number) => string
  statSkipped: (n: number) => string
  statFailed: (n: number) => string
  badgeDone: string
  badgeSkipped: string
  badgeFailed: string
  noEntries: string
}

function getBatchStrings(locale?: string): BatchStrings {
  const isZh = (locale ?? 'zh-CN').toLowerCase().startsWith('zh')
  if (isZh) {
    return {
      title: '批量生成 Lottie 封面图',
      subtitle: '自动识别 Lottie（.json / .lottie / .lot），跳过普通 JSON，将动效渲染为 Pixcall 列表封面',
      framePosition: '截取帧位置',
      frameStart: '开头 (10%)',
      frameMid: '中间 (45%)',
      frameEnd: '靠后 (75%)',
      bgLabel: '封面背景',
      bgTransparent: '透明 PNG',
      bgLight: '浅色背景',
      bgDark: '深色背景',
      runSelected: '重新生成选中项',
      runLibrary: '扫描全库所有 Lottie',
      running: '生成中…',
      ready: (count) => `已加载 ${count} 个候选文件`,
      processing: (done, total, name) => `正在处理 (${done}/${total})：${name}`,
      finished: (ok, skipped, failed) =>
        `处理完成：成功生成 ${ok} 个封面，跳过 ${skipped} 个非 Lottie 文件，失败 ${failed} 个`,
      statOk: (n) => `成功 ${n}`,
      statSkipped: (n) => `跳过 ${n}`,
      statFailed: (n) => `失败 ${n}`,
      badgeDone: '封面已更新',
      badgeSkipped: '非 Lottie，已跳过',
      badgeFailed: '生成失败',
      noEntries: '当前没有找到可处理的 .json / .lottie / .lot 文件',
    }
  }
  return {
    title: 'Batch Generate Lottie Thumbnails',
    subtitle: 'Detects Lottie (.json / .lottie / .lot), skips plain JSON, and writes visual thumbnails to Pixcall',
    framePosition: 'Capture Frame',
    frameStart: 'Early (10%)',
    frameMid: 'Middle (45%)',
    frameEnd: 'Late (75%)',
    bgLabel: 'Background',
    bgTransparent: 'Transparent PNG',
    bgLight: 'Light',
    bgDark: 'Dark',
    runSelected: 'Re-run Selected',
    runLibrary: 'Scan Entire Library',
    running: 'Processing…',
    ready: (count) => `Loaded ${count} candidate file(s)`,
    processing: (done, total, name) => `Processing (${done}/${total}): ${name}`,
    finished: (ok, skipped, failed) =>
      `Done: ${ok} updated, ${skipped} skipped (non-Lottie), ${failed} failed`,
    statOk: (n) => `Updated ${n}`,
    statSkipped: (n) => `Skipped ${n}`,
    statFailed: (n) => `Failed ${n}`,
    badgeDone: 'Updated',
    badgeSkipped: 'Not Lottie',
    badgeFailed: 'Failed',
    noEntries: 'No .json / .lottie / .lot files found',
  }
}

function resolveColorMode(mode?: ColorMode): 'light' | 'dark' {
  if (mode === 'dark') return 'dark'
  if (mode === 'light') return 'light'
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function isCandidateEntry(entry: Entry): boolean {
  return (
    LOTTIE_EXT_RE.test(entry.name) ||
    entry.contentType === 'application/json' ||
    entry.contentType === 'application/vnd.lottie+json' ||
    entry.contentType === 'application/x-lottie' ||
    entry.contentType === 'application/zip+dotlottie'
  )
}

async function fetchSelectedEntries(context: PluginContext | null): Promise<Entry[]> {
  const ids = context?.invocation?.selection?.entryIds
  if (ids && ids.length > 0) {
    const out: Entry[] = []
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = await pixcall.entries.getByIds<Entry>(ids.slice(i, i + 100))
      out.push(...chunk)
    }
    return out.filter(isCandidateEntry)
  }

  const out: Entry[] = []
  let cursor: string | undefined
  do {
    const page = await pixcall.entries.listSelected<Entry>({ limit: 200, cursor })
    out.push(...page.entries)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return out.filter(isCandidateEntry)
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
    cursor = page.nextCursor ?? undefined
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

  root.innerHTML = `
    <div class="batch-shell">
      <div class="batch-header">
        <div class="batch-title-block">
          <h1>${s.title}</h1>
          <p>${s.subtitle}</p>
        </div>
      </div>

      <div class="batch-toolbar">
        <div class="batch-options">
          <label class="option-label">
            <span>${s.framePosition}</span>
            <select class="select-control" id="frame-ratio-select">
              <option value="0.1">${s.frameStart}</option>
              <option value="0.45" selected>${s.frameMid}</option>
              <option value="0.75">${s.frameEnd}</option>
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
        </div>

        <div class="batch-actions">
          <button class="btn btn-pill" id="run-selected-btn">${s.runSelected}</button>
          <button class="btn btn-primary" id="run-library-btn">${s.runLibrary}</button>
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

  const frameSelect = document.getElementById('frame-ratio-select') as HTMLSelectElement
  const bgSelect = document.getElementById('bg-color-select') as HTMLSelectElement
  const runSelectedBtn = document.getElementById('run-selected-btn') as HTMLButtonElement
  const runLibraryBtn = document.getElementById('run-library-btn') as HTMLButtonElement
  const statusText = document.getElementById('status-text') as HTMLSpanElement
  const percentText = document.getElementById('percent-text') as HTMLSpanElement
  const progressFill = document.getElementById('progress-fill') as HTMLDivElement
  const statOk = document.getElementById('stat-ok') as HTMLSpanElement
  const statSkipped = document.getElementById('stat-skipped') as HTMLSpanElement
  const statFailed = document.getElementById('stat-failed') as HTMLSpanElement
  const resultGrid = document.getElementById('result-grid') as HTMLDivElement

  const fileServer = context?.library.fileServer?.replace(TRAILING_SLASHES, '')
  let busy = false

  const setBusy = (next: boolean) => {
    busy = next
    runSelectedBtn.disabled = next
    runLibraryBtn.disabled = next
    frameSelect.disabled = next
    bgSelect.disabled = next
  }

  const addResultCard = (name: string, kind: 'ok' | 'skipped' | 'err', thumbDataUrl?: string, detail?: string) => {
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
      thumb.textContent = kind === 'skipped' ? 'JSON' : '!'
    }

    const nameEl = document.createElement('div')
    nameEl.className = 'result-name'
    nameEl.title = name
    nameEl.textContent = name

    const stEl = document.createElement('div')
    stEl.className = `result-status ${kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : ''}`
    stEl.textContent =
      kind === 'ok' ? s.badgeDone : kind === 'skipped' ? s.badgeSkipped : detail || s.badgeFailed

    card.append(thumb, nameEl, stEl)
    resultGrid.appendChild(card)
  }

  const runBatch = async (entries: Entry[]) => {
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

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      updateCounters(i, entries.length, entry.name)
      try {
        const masterUrl = `${fileServer}/masters/${encodeURIComponent(entry.id)}`
        const resp = await fetch(masterUrl)
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`)
        }
        const buffer = await resp.arrayBuffer()
        const parsed = parseLottieBuffer(buffer, entry.name)
        if (parsed.kind === 'plain-json') {
          skipped++
          addResultCard(entry.name, 'skipped')
          continue
        }
        const item = parsed.animations[0]
        const meta = extractLottieMeta(item.data)
        const targetFrame = Math.round(meta.totalFrames * ratio)
        const dataUrl = await renderFrameToDataUrl(item.data, targetFrame, {
          maxDimension: 512,
          backgroundColor,
          autoFallbackIfBlank: true,
        })
        await updateEntryThumbnail(entry.id, dataUrl)
        await pixcall.storage.set(`auto-thumb:${entry.id}`, 'batch').catch(() => {})
        ok++
        addResultCard(entry.name, 'ok', dataUrl)
      } catch (err) {
        failed++
        addResultCard(entry.name, 'err', undefined, err instanceof Error ? err.message : String(err))
      }
    }

    updateCounters(entries.length, entries.length)
    statusText.textContent = s.finished(ok, skipped, failed)
    setBusy(false)
  }

  runSelectedBtn.addEventListener('click', async () => {
    const selected = await fetchSelectedEntries(context)
    await runBatch(selected)
  })

  runLibraryBtn.addEventListener('click', async () => {
    statusText.textContent = s.running
    const all = await fetchAllLibraryCandidates()
    await runBatch(all)
  })

  // Auto-run immediately for currently selected items when opened from context menu
  if (context) {
    const initialSelected = await fetchSelectedEntries(context)
    if (initialSelected.length > 0) {
      await runBatch(initialSelected)
    } else {
      statusText.textContent = s.ready(0)
    }
  } else {
    statusText.textContent = s.noEntries
  }
}

void main()
