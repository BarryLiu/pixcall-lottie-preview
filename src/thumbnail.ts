import lottie from 'lottie-web'
import type { LottieJsonData } from './lottieParser'

export async function renderFrameToDataUrl(
  animationData: LottieJsonData,
  frame: number,
  maxDimension = 800
): Promise<string> {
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

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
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
      context: ctx,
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

    const clampedFrame = Math.max(0, Math.min(frame, Math.max(0, anim.totalFrames - 1)))
    anim.goToAndStop(clampedFrame, true)
    // Wait one animation frame for canvas draw / embedded images to flush
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    return canvas.toDataURL('image/png')
  } finally {
    anim.destroy()
    container.remove()
  }
}
