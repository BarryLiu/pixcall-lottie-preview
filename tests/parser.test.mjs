import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import {
  extractLottieMeta,
  isLottieJson,
  isRiveBuffer,
  parseLottieBuffer,
} from '../src/lottieParser.ts'

const SAMPLE_LOTTIE = {
  v: '5.12.2',
  nm: 'Pulse Dot',
  fr: 60,
  ip: 0,
  op: 120,
  w: 400,
  h: 400,
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'Circle',
      sr: 1,
      ks: {},
      ip: 0,
      op: 120,
      st: 0,
    },
  ],
}

test('identifies valid Lottie JSON and extracts metadata', () => {
  assert.equal(isLottieJson(SAMPLE_LOTTIE), true)
  const meta = extractLottieMeta(SAMPLE_LOTTIE)
  assert.equal(meta.width, 400)
  assert.equal(meta.height, 400)
  assert.equal(meta.fps, 60)
  assert.equal(meta.totalFrames, 120)
  assert.equal(meta.durationSeconds, 2)
  assert.equal(meta.layerCount, 1)
})

test('falls back cleanly for non-Lottie JSON files', () => {
  const plain = JSON.stringify({ name: 'demo', version: '1.0.0' })
  const buf = new TextEncoder().encode(plain).buffer
  const result = parseLottieBuffer(buf, 'package.json')
  assert.equal(result.kind, 'plain-json')
  assert.match(result.formattedJson, /"name": "demo"/)
})

test('parses dotLottie v1 archive and inlines embedded images', () => {
  const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const lottieWithImage = {
    ...SAMPLE_LOTTIE,
    assets: [{ id: 'img_0', u: 'images/', p: 'logo.png', e: 0 }],
  }
  const archive = zipSync({
    'manifest.json': strToU8(
      JSON.stringify({ animations: [{ id: 'hero', name: 'Hero Anim' }] })
    ),
    'animations/hero.json': strToU8(JSON.stringify(lottieWithImage)),
    'images/logo.png': pngBytes,
  })

  const result = parseLottieBuffer(archive.buffer, 'hero.lottie')
  assert.equal(result.kind, 'dotlottie')
  assert.equal(result.animations.length, 1)
  assert.equal(result.animations[0].name, 'Hero Anim')
  const asset = result.animations[0].data.assets?.[0]
  assert.equal(asset?.e, 1)
  assert.equal(asset?.u, '')
  assert.match(String(asset?.p), /^data:image\/png;base64,/)
})

test('parses dotLottie v2 archive layout (a/ directory)', () => {
  const archive = zipSync({
    'manifest.json': strToU8(
      JSON.stringify({ version: '2', animations: [{ id: 'v2anim' }] })
    ),
    'a/v2anim.json': strToU8(JSON.stringify(SAMPLE_LOTTIE)),
  })

  const result = parseLottieBuffer(archive.buffer, 'v2.lottie')
  assert.equal(result.kind, 'dotlottie')
  assert.equal(result.animations.length, 1)
  assert.equal(result.animations[0].id, 'v2anim')
  assert.equal(result.animations[0].name, 'Pulse Dot')
})

test('detects Rive binary header and .riv extension', () => {
  const riveMagic = new Uint8Array([0x52, 0x49, 0x56, 0x45, 0x07, 0x00]).buffer
  assert.equal(isRiveBuffer(riveMagic, 'unknown.bin'), true)
  assert.equal(isRiveBuffer(new Uint8Array([1, 2, 3, 4]).buffer, 'hero.riv'), true)
  assert.equal(isRiveBuffer(new TextEncoder().encode('{}').buffer, 'demo.json'), false)
})
