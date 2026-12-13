import { Alignment, Fit, Layout, Rive, RuntimeLoader, StateMachineInputType, type StateMachineInput } from '@rive-app/canvas'
import riveWasmUrl from '@rive-app/canvas/rive.wasm?url'
import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import type { ExportedGifResult } from './gifExporter'

export { StateMachineInputType, type StateMachineInput }

export interface RiveArtboardInfo {
  name: string
  animations: string[]
  stateMachines: Array<{
    name: string
    inputs: Array<{
      name: string
      type: StateMachineInputType
      initialValue?: boolean | number
    }>
  }>
}

export interface LoadedRiveSession {
  rive: Rive
  artboards: RiveArtboardInfo[]
  activeArtboard: string
  activeMode: 'stateMachine' | 'animation' | 'none'
  activeTrackName: string
  width: number
  height: number
  getInputs: () => StateMachineInput[]
  switchTrack: (artboard: string, mode: 'stateMachine' | 'animation', name: string) => void
  destroy: () => void
}

let wasmConfigured = false

export function ensureRiveWasmConfigured(): void {
  if (wasmConfigured) return
  wasmConfigured = true
  RuntimeLoader.setWasmUrl(new URL(riveWasmUrl, window.location.href).href)
}

export function isRiveBuffer(buffer: ArrayBuffer, fileName = ''): boolean {
  const bytes = new Uint8Array(buffer)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x56 &&
    bytes[3] === 0x45
  ) {
    return true
  }
  return /\.riv$/i.test(fileName)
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

function countVisiblePixels(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): number {
  const stepX = Math.max(1, Math.floor(width / 48))
  const stepY = Math.max(1, Math.floor(height / 48))
  const data = ctx.getImageData(0, 0, width, height).data
  let count = 0
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      if (data[(y * width + x) * 4 + 3] > 12) count++
    }
  }
  return count
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function extractArtboards(rive: Rive): RiveArtboardInfo[] {
  const raw = rive.contents?.artboards ?? []
  return raw.map((ab) => ({
    name: ab.name,
    animations: Array.isArray(ab.animations) ? [...ab.animations] : [],
    stateMachines: Array.isArray(ab.stateMachines)
      ? ab.stateMachines.map((sm) => ({
          name: sm.name,
          inputs: Array.isArray(sm.inputs) ? [...sm.inputs] : [],
        }))
      : [],
  }))
}

function pickInitialTrack(artboard?: RiveArtboardInfo): {
  mode: 'stateMachine' | 'animation' | 'none'
  name: string
} {
  if (!artboard) return { mode: 'none', name: '' }
  if (artboard.stateMachines.length > 0) {
    return { mode: 'stateMachine', name: artboard.stateMachines[0].name }
  }
  if (artboard.animations.length > 0) {
    return { mode: 'animation', name: artboard.animations[0] }
  }
  return { mode: 'none', name: '' }
}

export async function mountRiveCanvas(options: {
  canvas: HTMLCanvasElement
  buffer: ArrayBuffer
  autoplay?: boolean
  preferAnimationOnly?: boolean
  onStateChange?: () => void
}): Promise<LoadedRiveSession> {
  ensureRiveWasmConfigured()

  const bufferCopy = options.buffer.slice(0)
  const autoplay = options.autoplay ?? true

  let activeArtboard = ''
  let activeMode: 'stateMachine' | 'animation' | 'none' = 'none'
  let activeTrackName = ''
  let artboards: RiveArtboardInfo[] = []
  let width = 512
  let height = 512

  const rive = await new Promise<Rive>((resolve, reject) => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true
        reject(new Error('Timed out loading Rive file'))
      }
    }, 10000)

    const instance = new Rive({
      buffer: bufferCopy,
      canvas: options.canvas,
      autoplay: false,
      layout: new Layout({
        fit: Fit.Contain,
        alignment: Alignment.Center,
      }),
      onLoad: () => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        resolve(instance)
      },
      onLoadError: (err) => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        reject(new Error(typeof err === 'string' ? err : 'Failed to parse Rive file'))
      },
    })
  })

  artboards = extractArtboards(rive)
  const bounds = rive.bounds
  if (bounds) {
    const bw = Math.round(bounds.maxX - bounds.minX)
    const bh = Math.round(bounds.maxY - bounds.minY)
    if (bw > 0 && bh > 0) {
      width = bw
      height = bh
    }
  }

  const firstAb = artboards[0]
  activeArtboard = firstAb?.name ?? ''

  const initial =
    options.preferAnimationOnly && firstAb && firstAb.animations.length > 0
      ? { mode: 'animation' as const, name: firstAb.animations[0] }
      : pickInitialTrack(firstAb)

  activeMode = initial.mode
  activeTrackName = initial.name

  const applyTrack = (
    abName: string,
    mode: 'stateMachine' | 'animation' | 'none',
    trackName: string,
    shouldPlay: boolean
  ) => {
    activeArtboard = abName
    activeMode = mode
    activeTrackName = trackName

    if (mode === 'stateMachine' && trackName) {
      rive.reset({
        artboard: abName || undefined,
        stateMachine: trackName,
        autoplay: shouldPlay,
      })
    } else if (mode === 'animation' && trackName) {
      rive.reset({
        artboard: abName || undefined,
        animations: trackName,
        autoplay: shouldPlay,
      })
    } else {
      rive.reset({
        artboard: abName || undefined,
        autoplay: shouldPlay,
      })
    }

    rive.resizeDrawingSurfaceToCanvas()
    const nextBounds = rive.bounds
    if (nextBounds) {
      const bw = Math.round(nextBounds.maxX - nextBounds.minX)
      const bh = Math.round(nextBounds.maxY - nextBounds.minY)
      if (bw > 0 && bh > 0) {
        width = bw
        height = bh
      }
    }
    options.onStateChange?.()
  }

  applyTrack(activeArtboard, activeMode, activeTrackName, autoplay)

  return {
    rive,
    artboards,
    get activeArtboard() {
      return activeArtboard
    },
    get activeMode() {
      return activeMode
    },
    get activeTrackName() {
      return activeTrackName
    },
    get width() {
      return width
    },
    get height() {
      return height
    },
    getInputs() {
      if (activeMode !== 'stateMachine' || !activeTrackName) return []
      return rive.stateMachineInputs(activeTrackName) ?? []
    },
    switchTrack(abName, mode, name) {
      applyTrack(abName, mode, name, true)
    },
    destroy() {
      try {
        rive.cleanup()
      } catch {
        // Ignore cleanup errors
      }
    },
  }
}

export async function renderRiveThumbnailDataUrl(
  buffer: ArrayBuffer,
  options: {
    maxDimension?: number
    backgroundColor?: string | null
    advanceMs?: number
  } = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 512
  const backgroundColor = options.backgroundColor ?? null

  const canvas = document.createElement('canvas')
  canvas.width = maxDimension
  canvas.height = maxDimension
  canvas.style.position = 'fixed'
  canvas.style.left = '0'
  canvas.style.top = '0'
  canvas.style.width = `${maxDimension}px`
  canvas.style.height = `${maxDimension}px`
  canvas.style.opacity = '0'
  canvas.style.pointerEvents = 'none'
  canvas.style.zIndex = '-1'
  document.body.appendChild(canvas)

  let session: LoadedRiveSession | null = null
  try {
    session = await mountRiveCanvas({
      canvas,
      buffer,
      autoplay: true,
    })

    const srcW = Math.max(1, session.width)
    const srcH = Math.max(1, session.height)
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH))
    const outW = Math.max(64, Math.round(srcW * scale))
    const outH = Math.max(64, Math.round(srcH * scale))

    canvas.width = outW
    canvas.height = outH
    canvas.style.width = `${outW}px`
    canvas.style.height = `${outH}px`
    session.rive.resizeDrawingSurfaceToCanvas()

    const outCanvas = document.createElement('canvas')
    outCanvas.width = outW
    outCanvas.height = outH
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true })
    if (!outCtx) throw new Error('Failed to create 2D canvas context')

    // Fast path: check right after 2 frames (~32ms); only wait longer if intro starts blank
    const waitSteps = options.advanceMs !== undefined ? [options.advanceMs] : [0, 120, 320]
    let visible = 0
    for (const delay of waitSteps) {
      if (delay > 0) {
        await waitMs(delay)
      }
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
      outCtx.clearRect(0, 0, outW, outH)
      outCtx.drawImage(canvas, 0, 0, outW, outH)
      visible = countVisiblePixels(outCtx, outW, outH)
      if (visible >= 12) {
        break
      }
    }
    session.rive.pause()

    if (visible === 0) {
      throw new Error('Rendered Rive frame is completely blank')
    }

    if (backgroundColor) {
      const bgCanvas = document.createElement('canvas')
      bgCanvas.width = outW
      bgCanvas.height = outH
      const bgCtx = bgCanvas.getContext('2d')
      if (bgCtx) {
        bgCtx.fillStyle = backgroundColor
        bgCtx.fillRect(0, 0, outW, outH)
        bgCtx.drawImage(outCanvas, 0, 0)
        return bgCanvas.toDataURL('image/png')
      }
    }

    return outCanvas.toDataURL('image/png')
  } finally {
    session?.destroy()
    canvas.remove()
  }
}

export async function exportRiveToGif(
  buffer: ArrayBuffer,
  options: {
    fps?: number
    maxDimension?: number
    backgroundColor?: string | null
    durationSec?: number
    artboard?: string
    mode?: 'stateMachine' | 'animation'
    trackName?: string
  } = {}
): Promise<ExportedGifResult> {
  const fps = Math.max(8, Math.min(30, options.fps ?? 20))
  const maxDimension = Math.max(64, Math.min(640, options.maxDimension ?? 360))
  const backgroundColor = options.backgroundColor ?? null
  const durationSec = Math.max(0.5, Math.min(8, options.durationSec ?? 2.4))
  const frameCount = Math.max(6, Math.round(durationSec * fps))
  const delayMs = Math.max(20, Math.round(1000 / fps))

  const canvas = document.createElement('canvas')
  canvas.width = maxDimension
  canvas.height = maxDimension
  canvas.style.position = 'fixed'
  canvas.style.left = '0'
  canvas.style.top = '0'
  canvas.style.width = `${maxDimension}px`
  canvas.style.height = `${maxDimension}px`
  canvas.style.opacity = '0'
  canvas.style.pointerEvents = 'none'
  canvas.style.zIndex = '-1'
  document.body.appendChild(canvas)

  let session: LoadedRiveSession | null = null
  try {
    session = await mountRiveCanvas({
      canvas,
      buffer,
      autoplay: true,
    })

    if (options.artboard && options.mode && options.trackName) {
      session.switchTrack(options.artboard, options.mode, options.trackName)
    }

    const srcW = Math.max(1, session.width)
    const srcH = Math.max(1, session.height)
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH))
    const width = Math.max(32, Math.round(srcW * scale))
    const height = Math.max(32, Math.round(srcH * scale))

    canvas.width = width
    canvas.height = height
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    session.rive.resizeDrawingSurfaceToCanvas()

    const scratchCanvas = document.createElement('canvas')
    scratchCanvas.width = width
    scratchCanvas.height = height
    const scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true })
    if (!scratchCtx) throw new Error('Failed to create 2D canvas context')

    const gif = GIFEncoder()
    const transparent = !backgroundColor
    const format = transparent ? 'rgba4444' : 'rgb565'

    for (let i = 0; i < frameCount; i++) {
      await waitMs(delayMs)
      scratchCtx.clearRect(0, 0, width, height)
      if (backgroundColor) {
        scratchCtx.fillStyle = backgroundColor
        scratchCtx.fillRect(0, 0, width, height)
      }
      scratchCtx.drawImage(canvas, 0, 0, width, height)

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
    }

    gif.finish()
    const bytes = gif.bytes()
    return {
      bytes,
      dataUrl: `data:image/gif;base64,${bytesToBase64(bytes)}`,
      width,
      height,
      frameCount,
    }
  } finally {
    session?.destroy()
    canvas.remove()
  }
}
