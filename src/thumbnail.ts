import lottie from 'lottie-web'
import type { LottieJsonData } from './lottieParser'

export interface RenderThumbOptions {
  maxDimension?: number
  backgroundColor?: string | null
  autoFallbackIfBlank?: boolean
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
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha > 12) count++
    }
  }
  return count
}

function waitFrames(n = 2): Promise<void> {
  return new Promise((resolve) => {
    let remaining = n
    const tick = () => {
      remaining--
      if (remaining <= 0) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

async function renderViaCanvasRenderer(
  animationData: LottieJsonData,
  width: number,
  height: number,
  candidateFrames: number[],
  autoFallbackIfBlank: boolean
): Promise<{ canvas: HTMLCanvasElement; visibleSamples: number }> {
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

    const maxFrame = Math.max(0, Math.floor(anim.totalFrames - 1))
    const clamp = (f: number) => Math.max(0, Math.min(Math.round(f), maxFrame))

    let bestCanvas: HTMLCanvasElement | null = null
    let bestVisible = 0

    for (const rawFrame of candidateFrames) {
      anim.goToAndStop(clamp(rawFrame), true)
      await waitFrames(2)
      const srcCanvas = container.querySelector('canvas')
      if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) continue

      const copy = document.createElement('canvas')
      copy.width = width
      copy.height = height
      const copyCtx = copy.getContext('2d', { willReadFrequently: true })
      if (!copyCtx) continue
      copyCtx.drawImage(srcCanvas, 0, 0, width, height)
      const visible = countVisiblePixels(copyCtx, width, height)

      if (visible > bestVisible || !bestCanvas) {
        bestVisible = visible
        bestCanvas = copy
      }
      if (!autoFallbackIfBlank || visible >= 12) {
        break
      }
    }

    if (!bestCanvas) {
      const empty = document.createElement('canvas')
      empty.width = width
      empty.height = height
      return { canvas: empty, visibleSamples: 0 }
    }
    return { canvas: bestCanvas, visibleSamples: bestVisible }
  } finally {
    anim.destroy()
    container.remove()
  }
}

async function renderViaSvgFallback(
  animationData: LottieJsonData,
  width: number,
  height: number,
  frame: number
): Promise<{ canvas: HTMLCanvasElement; visibleSamples: number }> {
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
    renderer: 'svg',
    loop: false,
    autoplay: false,
    animationData: structuredClone(animationData),
  })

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

    const maxFrame = Math.max(0, Math.floor(anim.totalFrames - 1))
    const clamped = Math.max(0, Math.min(Math.round(frame), maxFrame))
    anim.goToAndStop(clamped, true)
    await waitFrames(2)

    const svg = container.querySelector('svg')
    if (!svg) {
      throw new Error('SVG renderer produced no SVG element')
    }
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    svg.setAttribute('width', String(width))
    svg.setAttribute('height', String(height))

    const svgStr = new XMLSerializer().serializeToString(svg)
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    try {
      const img = new Image()
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Failed to rasterize SVG thumbnail'))
        img.src = url
      })

      const out = document.createElement('canvas')
      out.width = width
      out.height = height
      const ctx = out.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error('Failed to get 2D canvas context')
      ctx.drawImage(img, 0, 0, width, height)
      const visibleSamples = countVisiblePixels(ctx, width, height)
      return { canvas: out, visibleSamples }
    } finally {
      URL.revokeObjectURL(url)
    }
  } finally {
    anim.destroy()
    container.remove()
  }
}

export async function renderFrameToDataUrl(
  animationData: LottieJsonData,
  frame: number,
  options: RenderThumbOptions = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 512
  const backgroundColor = options.backgroundColor ?? null
  const autoFallbackIfBlank = options.autoFallbackIfBlank ?? false

  const srcW = Math.max(1, animationData.w)
  const srcH = Math.max(1, animationData.h)
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH))
  const width = Math.max(64, Math.round(srcW * scale))
  const height = Math.max(64, Math.round(srcH * scale))

  const totalFrames = Math.max(1, Math.round(animationData.op - animationData.ip))
  const maxFrame = Math.max(0, totalFrames - 1)
  const clamp = (f: number) => Math.max(0, Math.min(Math.round(f), maxFrame))

  const candidateFrames = autoFallbackIfBlank
    ? Array.from(
        new Set([
          clamp(frame),
          clamp(maxFrame * 0.5),
          clamp(maxFrame * 0.25),
          clamp(maxFrame * 0.75),
          clamp(maxFrame * 0.1),
          0,
        ])
      )
    : [clamp(frame)]

  let result = await renderViaCanvasRenderer(
    animationData,
    width,
    height,
    candidateFrames,
    autoFallbackIfBlank
  )

  // Fallback to SVG rasterization if Canvas renderer produced a blank frame
  if (result.visibleSamples === 0) {
    result = await renderViaSvgFallback(animationData, width, height, candidateFrames[0])
  }

  if (result.visibleSamples === 0) {
    throw new Error('Rendered frame is completely blank')
  }

  if (!backgroundColor) {
    return result.canvas.toDataURL('image/png')
  }

  const outCanvas = document.createElement('canvas')
  outCanvas.width = width
  outCanvas.height = height
  const outCtx = outCanvas.getContext('2d')
  if (!outCtx) {
    return result.canvas.toDataURL('image/png')
  }
  outCtx.fillStyle = backgroundColor
  outCtx.fillRect(0, 0, width, height)
  outCtx.drawImage(result.canvas, 0, 0)
  return outCanvas.toDataURL('image/png')
}
