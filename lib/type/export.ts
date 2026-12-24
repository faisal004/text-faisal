import type { Design } from './design'
import { Engine, RAMP } from './engine'
import { buildField } from './field'
import { isLight } from './design'

export const SHAPES = { Screen: null, Square: 1, Portrait: 4 / 5, Story: 9 / 16, Wide: 16 / 9 } as const
export type ShapeName = keyof typeof SHAPES

const MARGIN = 0.09

function frame(aspect: number, longest: number) {
  const width = Math.round(aspect >= 1 ? longest : longest * aspect) & ~1
  const height = Math.round(aspect >= 1 ? longest / aspect : longest) & ~1
  return { width, height }
}

/** A second engine off screen, so the one on the page never flickers or changes size. */
async function studio(design: Design, aspect: number, longest: number) {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, frame(aspect, longest))
  const margin = MARGIN * Math.min(1, aspect)
  const field = await buildField(design, aspect, { top: margin, right: margin, bottom: margin, left: margin }, 2000)
  const engine = new Engine(canvas)
  engine.setField(field, true)
  return { canvas, engine }
}

export async function renderPng(design: Design, time: number, aspect: number, transparent: boolean) {
  const { canvas, engine } = await studio(design, aspect, 3840)
  try {
    engine.draw(design, time, { width: canvas.width, height: canvas.height, transparent })
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The image could not be made'))), 'image/png'))
  } finally {
    engine.release()
  }
}

const VIDEO_TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
export const videoType = () => (typeof MediaRecorder === 'undefined' ? undefined : VIDEO_TYPES.find(type => MediaRecorder.isTypeSupported(type)))
export const VIDEO_SECONDS = 6

export async function recordVideo(design: Design, time: number, aspect: number, onProgress: (progress: number) => void) {
  const type = videoType()
  if (!type) throw new Error('This browser cannot record video')
  const { canvas, engine } = await studio(design, aspect, 1920)
  const paint = (seconds: number) => engine.draw(design, time + seconds, { width: canvas.width, height: canvas.height })
  const stream = canvas.captureStream(60)
  const chunks: Blob[] = []
  try {
    paint(0)
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 18_000_000 })
    recorder.ondataavailable = event => chunks.push(event.data)
    await new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve()
      recorder.onerror = () => reject(new Error('The recording stopped'))
      recorder.start()
      const began = performance.now()
      const tick = () => {
        const seconds = (performance.now() - began) / 1000
        if (seconds >= VIDEO_SECONDS) return recorder.stop()
        paint(seconds)
        onProgress(seconds / VIDEO_SECONDS)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  } finally {
    stream.getTracks().forEach(track => track.stop())
    engine.release()
  }
  return { blob: new Blob(chunks, { type }), extension: type.includes('mp4') ? 'mp4' : 'webm' }
}

const TEXT_COLUMNS = 100

/** The ASCII material as real characters, shaded with the same lamp and ramp as the picture. */
export async function renderText(design: Design) {
  const aspect = 3
  const { data, width, height } = await buildField(design, aspect, { top: 0.02, right: 0.02, bottom: 0.02, left: 0.02 }, 1200)
  const cellWidth = width / TEXT_COLUMNS, cellHeight = cellWidth * 2
  const depth = 0.25 + (design.puff / 100) * 1.15
  // On a light page dense characters read as dark, so the ramp has to run the other way.
  const inked = isLight(design.colors[0])
  const rise = (x: number, y: number) => data[(Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))) * 2 + 1]
  const lines: string[] = []
  for (let row = 0; (row + 0.5) * cellHeight < height; row++) {
    let line = ''
    for (let column = 0; column < TEXT_COLUMNS; column++) {
      const x = Math.round((column + 0.5) * cellWidth), y = Math.round((row + 0.5) * cellHeight)
      if (data[(y * width + x) * 2] <= 0) { line += ' '; continue }
      const step = 2 * height ** -1 * 2
      const nx = (-(rise(x + 2, y) - rise(x - 2, y)) / step) * depth * depth
      const ny = ((rise(x, y + 2) - rise(x, y - 2)) / step) * depth * depth
      const nz = Math.sqrt(Math.max(0, 2 * rise(x, y))) * depth + 1e-4
      const lx = design.light.x * aspect - x / height, ly = y / height - design.light.y, lz = 0.55
      const lit = 0.2 + (0.8 * Math.max(0, nx * lx + ny * ly + nz * lz)) / (Math.hypot(nx, ny, nz) * Math.hypot(lx, ly, lz))
      const value = inked ? 1.15 - lit : lit
      line += RAMP[Math.max(1, Math.min(RAMP.length - 1, Math.floor(value * RAMP.length)))]
    }
    lines.push(line.trimEnd())
  }
  while (lines.length && !lines[0]) lines.shift()
  while (lines.length && !lines[lines.length - 1]) lines.pop()
  const indent = Math.min(...lines.filter(Boolean).map(line => line.search(/\S/)))
  return lines.map(line => line.slice(indent)).join('\n')
}

export function save(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
