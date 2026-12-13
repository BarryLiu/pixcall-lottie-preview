import { unzipSync, strFromU8 } from 'fflate'

export interface LottieAsset {
  id?: string
  u?: string
  p?: string
  e?: number
  [key: string]: unknown
}

export interface LottieJsonData {
  v?: string
  nm?: string
  fr: number
  ip: number
  op: number
  w: number
  h: number
  layers: unknown[]
  assets?: LottieAsset[]
  [key: string]: unknown
}

export interface ParsedLottieItem {
  id: string
  name: string
  data: LottieJsonData
  rawText?: string
}

export interface ParsedLottieBundle {
  kind: 'lottie-json' | 'dotlottie'
  animations: ParsedLottieItem[]
}

export interface ParsedNonLottieJson {
  kind: 'plain-json'
  formattedJson: string
}

export type ParseResult = ParsedLottieBundle | ParsedNonLottieJson

export interface LottieMeta {
  width: number
  height: number
  fps: number
  totalFrames: number
  durationSeconds: number
  layerCount: number
  version: string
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

export function isLottieJson(value: unknown): value is LottieJsonData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const obj = value as Record<string, unknown>
  if (!Array.isArray(obj.layers)) {
    return false
  }
  const hasTiming =
    typeof obj.fr === 'number' &&
    Number.isFinite(obj.fr) &&
    obj.fr > 0 &&
    typeof obj.ip === 'number' &&
    typeof obj.op === 'number' &&
    obj.op >= obj.ip
  const hasDimensions =
    typeof obj.w === 'number' &&
    obj.w > 0 &&
    typeof obj.h === 'number' &&
    obj.h > 0
  return hasTiming && hasDimensions
}

export function extractLottieMeta(data: LottieJsonData): LottieMeta {
  const fps = data.fr > 0 ? data.fr : 30
  const totalFrames = Math.max(1, Math.round(data.op - data.ip))
  const durationSeconds = totalFrames / fps
  return {
    width: Math.round(data.w),
    height: Math.round(data.h),
    fps: Math.round(fps * 100) / 100,
    totalFrames,
    durationSeconds,
    layerCount: Array.isArray(data.layers) ? data.layers.length : 0,
    version: typeof data.v === 'string' ? data.v : '',
  }
}

function isZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  )
}

function guessImageMime(path: string): string {
  const lower = path.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.avif')) return 'image/avif'
  return 'application/octet-stream'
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

function inlineDotLottieImages(
  data: LottieJsonData,
  files: Record<string, Uint8Array>
): LottieJsonData {
  if (!Array.isArray(data.assets) || data.assets.length === 0) {
    return data
  }

  const imageMap = new Map<string, string>()
  for (const [rawPath, fileBytes] of Object.entries(files)) {
    const normalized = rawPath.replace(/^\/+/, '')
    if (!/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(normalized)) {
      continue
    }
    const baseName = normalized.split('/').pop() ?? normalized
    const dataUrl = `data:${guessImageMime(normalized)};base64,${bytesToBase64(fileBytes)}`
    imageMap.set(normalized, dataUrl)
    imageMap.set(baseName, dataUrl)
  }

  if (imageMap.size === 0) {
    return data
  }

  const patchedAssets = data.assets.map((asset) => {
    if (!asset || typeof asset.p !== 'string' || asset.p.startsWith('data:')) {
      return asset
    }
    const combined = `${asset.u ?? ''}${asset.p}`.replace(/^\/+/, '')
    const matched =
      imageMap.get(combined) ??
      imageMap.get(`images/${asset.p}`) ??
      imageMap.get(`i/${asset.p}`) ??
      imageMap.get(asset.p.split('/').pop() ?? asset.p)

    if (!matched) {
      return asset
    }
    return {
      ...asset,
      u: '',
      p: matched,
      e: 1,
    }
  })

  return {
    ...data,
    assets: patchedAssets,
  }
}

interface DotLottieManifestAnimation {
  id?: string
  name?: string
}

interface DotLottieManifest {
  animations?: DotLottieManifestAnimation[]
}

function parseDotLottieArchive(bytes: Uint8Array): ParsedLottieBundle {
  const files = unzipSync(bytes)
  const fileEntries = Object.entries(files)

  let manifestAnims: DotLottieManifestAnimation[] = []
  const manifestEntry = files['manifest.json']
  if (manifestEntry) {
    try {
      const parsedManifest = JSON.parse(strFromU8(manifestEntry)) as DotLottieManifest
      if (Array.isArray(parsedManifest.animations)) {
        manifestAnims = parsedManifest.animations
      }
    } catch {
      // Fall back to scanning archive paths
    }
  }

  const animations: ParsedLottieItem[] = []
  const seenPaths = new Set<string>()

  const tryAddAnimationPath = (path: string, id: string, preferredName?: string) => {
    const normalized = path.replace(/^\/+/, '')
    if (seenPaths.has(normalized)) return
    const content = files[normalized]
    if (!content) return
    try {
      const rawText = strFromU8(content)
      const parsed = JSON.parse(rawText) as unknown
      if (isLottieJson(parsed)) {
        seenPaths.add(normalized)
        const patched = inlineDotLottieImages(parsed, files)
        animations.push({
          id,
          name: preferredName || patched.nm || id,
          data: patched,
          rawText,
        })
      }
    } catch {
      // Ignore invalid JSON inside archive
    }
  }

  for (const item of manifestAnims) {
    if (!item?.id) continue
    const candidates = [
      `animations/${item.id}.json`,
      `a/${item.id}.json`,
      `animations/${item.id}`,
      `a/${item.id}`,
      `${item.id}.json`,
    ]
    for (const candidate of candidates) {
      tryAddAnimationPath(candidate, item.id, item.name)
    }
  }

  // Fallback scan for any JSON animation files inside archive
  if (animations.length === 0) {
    for (const [path] of fileEntries) {
      const normalized = path.replace(/^\/+/, '')
      if (
        normalized === 'manifest.json' ||
        normalized.startsWith('__MACOSX/') ||
        !normalized.toLowerCase().endsWith('.json')
      ) {
        continue
      }
      const id = (normalized.split('/').pop() ?? normalized).replace(/\.json$/i, '')
      tryAddAnimationPath(normalized, id)
    }
  }

  if (animations.length === 0) {
    throw new Error('No valid Lottie animation found inside .lottie archive.')
  }

  return {
    kind: 'dotlottie',
    animations,
  }
}

export function parseLottieBuffer(buffer: ArrayBuffer, fileName = ''): ParseResult {
  const bytes = new Uint8Array(buffer)
  if (isZipSignature(bytes) || fileName.toLowerCase().endsWith('.lottie')) {
    if (isZipSignature(bytes)) {
      return parseDotLottieArchive(bytes)
    }
  }

  const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    throw new Error(`Invalid JSON or .lottie file: ${detail}`)
  }

  if (isLottieJson(parsed)) {
    const fallbackName = fileName.replace(/\.(json|lot|lottie)$/i, '') || 'Animation'
    return {
      kind: 'lottie-json',
      animations: [
        {
          id: 'default',
          name: typeof parsed.nm === 'string' && parsed.nm.trim() ? parsed.nm : fallbackName,
          data: parsed,
          rawText: text,
        },
      ],
    }
  }

  return {
    kind: 'plain-json',
    formattedJson: JSON.stringify(parsed, null, 2),
  }
}
