import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import lottie from 'lottie-web'
import pixcall, { type FolderId } from 'pixcall'
import type { LottieJsonData } from './lottieParser'

export interface ExportGifOptions {
  fps?: number
  maxDimension?: number
  backgroundColor?: string | null
  maxFrames?: number
  onProgress?: (current: number, total: number) => void
}

export interface ExportedGifResult {
  bytes: Uint8Array
  dataUrl: string
  width: number
  height: number
  frameCount: number
}

function waitFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

export async function exportLottieToGif(
  animationData: LottieJsonData,
  options: ExportGifOptions = {}
): Promise<ExportedGifResult> {
  const targetFps = Math.max(5, Math.min(30, options.fps ?? 20))
  const maxDimension = Math.max(64, Math.min(640, options.maxDimension ?? 360))
  const backgroundColor = options.backgroundColor ?? null
  const maxFrames = options.maxFrames ?? 180

  const srcW = Math.max(1, animationData.w)
  const srcH = Math.max(1, animationData.h)
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH))
  const width = Math.max(32, Math.round(srcW * scale))
  const height = Math.max(32, Math.round(srcH * scale))

  const srcFps = animationData.fr > 0 ? animationData.fr : 30
  const totalSrcFrames = Math.max(1, Math.round(animationData.op - animationData.ip))
  const durationSec = totalSrcFrames / srcFps
  const rawFrameCount = Math.max(1, Math.round(durationSec * targetFps))
  const frameCount = Math.min(maxFrames, rawFrameCount)
  const delayMs = Math.max(20, Math.round((durationSec * 1000) / frameCount))

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '0'
  container.style.top = '0'
  container.style.width = `${width}px`
  container.style.height = `${height}px`
  container.style.opacity = '0'
  container.style.pointerEvents = 'none'
  container.style.zIndex = '-1'
  document.body.appendChild(container)

  const anim = lottie.loadAnimation({
    container,
    renderer: 'canvas',
    loop: false,
    autoplay: false,
    animationData: structuredClone(animationData),
    rendererSettings: {
      clearCanvas: true,
      preserveAspectRatio: 'xMidYMid meet',
      dpr: 1,
    } as Record<string, unknown>,
  })

  const scratchCanvas = document.createElement('canvas')
  scratchCanvas.width = width
  scratchCanvas.height = height
  const scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true })
  if (!scratchCtx) {
    anim.destroy()
    container.remove()
    throw new Error('Failed to create 2D canvas context')
  }

  try {
    await new Promise<void>((resolve) => {
      if (anim.isLoaded) {
        resolve()
        return
      }
      const timer = window.setTimeout(resolve, 1500)
      anim.addEventListener('DOMLoaded', () => {
        window.clearTimeout(timer)
        resolve()
      })
    })

    const gif = GIFEncoder()
    const transparent = !backgroundColor
    const format = transparent ? 'rgba4444' : 'rgb565'

    for (let i = 0; i < frameCount; i++) {
      const lottieFrame =
        frameCount === 1 ? 0 : (i / frameCount) * Math.max(0, anim.totalFrames - 1)
      anim.goToAndStop(lottieFrame, true)
      await waitFrame()

      const srcCanvas = container.querySelector('canvas')
      if (!srcCanvas) {
        throw new Error('Lottie canvas renderer failed to mount')
      }

      scratchCtx.clearRect(0, 0, width, height)
      if (backgroundColor) {
        scratchCtx.fillStyle = backgroundColor
        scratchCtx.fillRect(0, 0, width, height)
      }
      scratchCtx.drawImage(srcCanvas, 0, 0, width, height)

      const { data: rgba } = scratchCtx.getImageData(0, 0, width, height)
      const palette = quantize(rgba, 256, {
        format,
        oneBitAlpha: transparent,
        clearAlpha: transparent,
        clearAlphaThreshold: 32,
      })

      let transparentIndex = -1
      if (transparent) {
        transparentIndex = palette.findIndex((c) => c.length >= 4 && c[3] === 0)
        if (transparentIndex === -1 && palette.length < 256) {
          palette.push([0, 0, 0, 0])
          transparentIndex = palette.length - 1
        }
      }

      const index = applyPalette(rgba, palette, format)
      gif.writeFrame(index, width, height, {
        palette,
        delay: delayMs,
        repeat: 0,
        transparent: transparent && transparentIndex >= 0,
        transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
        dispose: transparent ? 2 : 1,
      })

      options.onProgress?.(i + 1, frameCount)
    }

    gif.finish()
    const bytes = gif.bytes()
    const dataUrl = `data:image/gif;base64,${bytesToBase64(bytes)}`
    return {
      bytes,
      dataUrl,
      width,
      height,
      frameCount,
    }
  } finally {
    anim.destroy()
    container.remove()
  }
}

export function triggerGifDownload(bytes: Uint8Array, fileName: string) {
  const safeName = fileName.replace(/\.(json|lottie|lot|riv|gif)$/i, '') + '.gif'
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy], { type: 'image/gif' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = safeName
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function getParentDirPath(filePath?: string | null): string | undefined {
  if (!filePath) return undefined
  const normalized = filePath.replace(/[\\/]+$/, '')
  const lastSep = Math.max(normalized.lastIndexOf('/'), normalized.lastIndexOf('\\'))
  if (lastSep <= 0) return undefined
  return normalized.slice(0, lastSep)
}

function normalizePosixPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '')
}

export type PickedExportTarget =
  | { canceled: true }
  | { canceled: false; mode: 'library'; folderId: FolderId | null; dirPath: string }
  | { canceled: false; mode: 'download'; dirPath: string }

async function resolveOrCreateLibraryFolder(
  libraryRoot: string,
  chosenDir: string,
  siblingDir?: string,
  siblingFolderId?: FolderId | null
): Promise<FolderId | null | undefined> {
  const normRoot = normalizePosixPath(libraryRoot)
  const normChosen = normalizePosixPath(chosenDir)

  if (normChosen === normRoot) {
    return null
  }
  if (!normChosen.startsWith(`${normRoot}/`)) {
    return undefined
  }

  if (siblingDir && normalizePosixPath(siblingDir) === normChosen && siblingFolderId !== undefined) {
    return siblingFolderId
  }

  const relPath = normChosen.slice(normRoot.length + 1)
  const candidates = [relPath, `/${relPath}`, chosenDir]
  for (const candidate of candidates) {
    try {
      const found = await pixcall.folders.getByPath(candidate)
      if (found?.id) return found.id
    } catch {
      // Try next format
    }
  }

  // Walk segments and create any missing subfolder inside library
  const segments = relPath.split('/').filter(Boolean)
  let currentId: FolderId | null = null
  let builtPath = ''
  for (const seg of segments) {
    builtPath = builtPath ? `${builtPath}/${seg}` : seg
    let existing = await pixcall.folders.getByPath(builtPath).catch(() => null)
    if (!existing) {
      existing = await pixcall.folders.getByPath(`/${builtPath}`).catch(() => null)
    }
    if (existing?.id) {
      currentId = existing.id
      continue
    }
    if (!currentId) {
      // Cannot create root-level folder without a valid parentId string if SDK requires one
      const all = await pixcall.folders.list({ limit: 200 }).catch(() => ({ folders: [] }))
      const rootMatch = all.folders.find((f) => f.name === seg && !f.parentId)
      if (rootMatch?.id) {
        currentId = rootMatch.id
        continue
      }
      const created: { id: FolderId } = await pixcall.folders.create({ name: seg, parentId: '' })
      currentId = created.id
    } else {
      const created: { id: FolderId } = await pixcall.folders.create({
        name: seg,
        parentId: currentId,
      })
      currentId = created.id
    }
  }
  return currentId
}

export async function pickGifExportDirectory(options: {
  entryId?: string | null
  localFilePath?: string | null
  libraryPath?: string | null
  locale?: string
}): Promise<PickedExportTarget> {
  const isZh = (options.locale ?? 'zh-CN').toLowerCase().startsWith('zh')
  let siblingDir = getParentDirPath(options.localFilePath)
  let siblingFolderId: FolderId | null | undefined

  if (options.entryId) {
    if (!siblingDir) {
      const entryPath = await pixcall.entries.getPath(options.entryId).catch(() => null)
      siblingDir = getParentDirPath(entryPath)
    }
    const parentIds = await pixcall.entries.getParentIds(options.entryId).catch(() => [])
    siblingFolderId = parentIds[0] ?? null
  }

  const defaultPath = siblingDir ?? options.libraryPath ?? undefined

  const dialogResult = await pixcall.fs.showOpenDialog({
    title: isZh ? '选择 GIF 导出文件夹' : 'Choose GIF Export Folder',
    buttonLabel: isZh ? '导出到此文件夹' : 'Export Here',
    defaultPath,
    properties: ['openDirectory', 'createDirectory'],
  })

  if (dialogResult.canceled || !dialogResult.handles?.length) {
    return { canceled: true }
  }

  const handle = dialogResult.handles[0]
  const chosenDir = await pixcall.fs.resolvePath(handle)

  if (options.libraryPath) {
    const folderId = await resolveOrCreateLibraryFolder(
      options.libraryPath,
      chosenDir,
      siblingDir,
      siblingFolderId
    )
    if (folderId !== undefined) {
      return {
        canceled: false,
        mode: 'library',
        folderId,
        dirPath: chosenDir,
      }
    }
  }

  return {
    canceled: false,
    mode: 'download',
    dirPath: chosenDir,
  }
}

export async function saveExportedGif(
  gif: ExportedGifResult,
  baseName: string,
  target: Exclude<PickedExportTarget, { canceled: true }>
): Promise<'library' | 'download'> {
  const fileName = `${baseName.replace(/\.(json|lottie|lot|riv|gif)$/i, '')}.gif`
  if (target.mode === 'library') {
    await pixcall.entries.create({
      name: fileName,
      parentId: target.folderId,
      url: gif.dataUrl,
    })
    return 'library'
  }
  triggerGifDownload(gif.bytes, fileName)
  return 'download'
}
