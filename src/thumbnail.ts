import lottie from 'lottie-web'
import type { LottieJsonData } from './lottieParser'

export interface RenderThumbOptions {
  maxDimension?: number
  backgroundColor?: string | null
  autoFallbackIfBlank?: boolean
}

function hasVisiblePixels(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const stepX = Math.max(1, Math.floor(width / 32))
  const stepY = Math.max(1, Math.floor(height / 32))
  const data = ctx.getImageData(0, 0, width, height).data
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha > 12) return true
    }
  }
  return false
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

  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-99999px'
  container.style.top = '-99999px'
  container.style.width = `${width}px`
  container.style.height = `${height}px`
  container.style.pointerEvents = 'none'
  document.body.appendChild(container)

  const renderCanvas = document.createElement('canvas')
  renderCanvas.width = width
  renderCanvas.height = height
  const renderCtx = renderCanvas.getContext('2d', { willReadFrequently: true })
  if (!renderCtx) {
    container.remove()
    throw new Error('Failed to create 2D canvas context')
  }

  const clonedData = structuredClone(animationData)
  const anim = lottie.loadAnimation({
    container,
    renderer: 'canvas',
    loop: false,
    autoplay: false,
    animationData: clonedData,
    rendererSettings: {
      context: renderCtx,
      clearCanvas: true,
      preserveAspectRatio: 'xMidYMid meet',
    },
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

    for (const candidate of candidateFrames) {
      renderCtx.clearRect(0, 0, width, height)
      anim.goToAndStop(candidate, true)
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      if (!autoFallbackIfBlank || hasVisiblePixels(renderCtx, width, height)) {
        break
      }
    }

    if (!backgroundColor) {
      return renderCanvas.toDataURL('image/png')
    }

    const outCanvas = document.createElement('canvas')
    outCanvas.width = width
    outCanvas.height = height
    const outCtx = outCanvas.getContext('2d')
    if (!outCtx) {
      return renderCanvas.toDataURL('image/png')
    }
    outCtx.fillStyle = backgroundColor
    outCtx.fillRect(0, 0, width, height)
    outCtx.drawImage(renderCanvas, 0, 0)
    return outCanvas.toDataURL('image/png')
  } finally {
    anim.destroy()
    container.remove()
  }
}
