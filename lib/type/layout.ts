import { FONTS, type FontId } from './fonts'

/** Space to leave clear around the words, as fractions of the artboard height. */
export type Insets = { top: number; right: number; bottom: number; left: number }

export type Line = {
  text: string
  /** Index of the line's first character in the source text. */
  start: number
  x: number
  baseline: number
  /** x of every caret stop, one more than there are characters. */
  stops: number[]
}

/** All lengths are fractions of the artboard height. */
export type Layout = { lines: Line[]; size: number; top: number; bottom: number }

const UNIT = 200
/** Clear space between lines, in ems. */
const GAP = 0.09
let context: CanvasRenderingContext2D | null = null

const setFont = (ctx: CanvasRenderingContext2D, font: FontId, size: number) => {
  ctx.font = `${FONTS[font].weight} ${size}px ${FONTS[font].family}`
}

type Range = { text: string; start: number }

/** Greedy wrap. A break keeps its space at the end of the line above, so every character still has a home. */
function wrap(paragraph: Range, limit: number, measure: (text: string) => number): Range[] {
  const words = [...paragraph.text.matchAll(/\S+\s*|\s+/g)]
  const lines: Range[] = []
  let current: Range | null = null
  for (const word of words) {
    if (current && measure((current.text + word[0]).trimEnd()) <= limit) current.text += word[0]
    else {
      current = { text: word[0], start: paragraph.start + word.index }
      lines.push(current)
    }
  }
  return lines.length ? lines : [paragraph]
}

/** Breaks the text into whichever lines let it be set largest in the space there is. */
export function layoutText(text: string, font: FontId, aspect: number, insets: Insets): Layout {
  context ??= document.createElement('canvas').getContext('2d')!
  const ctx = context
  setFont(ctx, font, UNIT)
  const widths = new Map<string, number>()
  const measure = (part: string) => {
    let width = widths.get(part)
    if (width === undefined) widths.set(part, (width = ctx.measureText(part).width / UNIT))
    return width
  }

  const room = { width: Math.max(0.1, aspect - insets.left - insets.right), height: Math.max(0.1, 1 - insets.top - insets.bottom) }
  let start = 0
  const paragraphs = text.split('\n').map(part => {
    const paragraph = { text: part, start }
    start += part.length + 1
    return paragraph
  })

  const build = (lines: Range[]) => {
    // Each gap is set by the letters that face each other across it, so stacked lines sit close and never fuse.
    const extents = lines.map(line => {
      const box = ctx.measureText(line.text.trim() || 'x')
      return { up: box.actualBoundingBoxAscent / UNIT, down: box.actualBoundingBoxDescent / UNIT }
    })
    const drops = [extents[0].up]
    for (let index = 1; index < lines.length; index++) {
      drops.push(drops[index - 1] + Math.max(0.5, Math.max(0, extents[index - 1].down) + extents[index].up + GAP))
    }
    const height = drops[drops.length - 1] + Math.max(0, extents[extents.length - 1].down)
    const width = Math.max(0.2, ...lines.map(line => measure(line.text.trimEnd())))
    return { lines, drops, height, size: Math.min(room.width / width, room.height / height) }
  }

  const longestWord = Math.max(0.1, ...text.split(/\s+/).map(measure))
  const longestLine = Math.max(longestWord, ...paragraphs.map(paragraph => measure(paragraph.text.trimEnd())))
  let best = build(paragraphs)
  for (let step = 0; step < 24; step++) {
    const limit = longestWord + ((longestLine - longestWord) * step) / 24 + 0.001
    const candidate = build(paragraphs.flatMap(paragraph => wrap(paragraph, limit, measure)))
    if (candidate.size > best.size * 1.02) best = candidate
  }

  const { lines, drops, height, size } = best
  const top = insets.top + (room.height - height * size) / 2
  return {
    size,
    top,
    bottom: top + height * size,
    lines: lines.map((line, index) => {
      const x = insets.left + (room.width - measure(line.text.trimEnd()) * size) / 2
      return {
        ...line,
        x,
        baseline: top + drops[index] * size,
        stops: Array.from({ length: line.text.length + 1 }, (_, count) => x + measure(line.text.slice(0, count)) * size),
      }
    }),
  }
}

/** Draws the laid-out words and returns their coverage, one byte per pixel. */
export function rasterize(layout: Layout, font: FontId, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  setFont(ctx, font, layout.size * height)
  for (const line of layout.lines) ctx.fillText(line.text.trimEnd(), line.x * height, line.baseline * height)
  const pixels = ctx.getImageData(0, 0, width, height).data
  const alpha = new Uint8Array(width * height)
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3]
  return alpha
}

/** The caret stop nearest to a point. */
export function indexAt(layout: Layout, x: number, y: number) {
  const middle = (line: Line) => line.baseline - layout.size * 0.35
  const line = layout.lines.reduce((near, next) => (Math.abs(middle(next) - y) < Math.abs(middle(near) - y) ? next : near))
  let best = 0
  line.stops.forEach((stop, index) => { if (Math.abs(stop - x) < Math.abs(line.stops[best] - x)) best = index })
  return line.start + best
}

/** Which line holds this caret index, and where along it. */
export function caretAt(layout: Layout, index: number) {
  const line = layout.lines.findLast(candidate => candidate.start <= index) ?? layout.lines[0]
  return { line, x: line.stops[Math.min(index - line.start, line.stops.length - 1)] }
}
