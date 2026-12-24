import type { FontId } from '@/lib/type/fonts'
import { layoutText, rasterize } from '@/lib/type/layout'
import { CLASSIC } from './classic'

export type Face = FontId | 'classic'
export const FILLS = {
  block: { name: 'Block', sample: '██\n██' },
  braille: { name: 'Braille', sample: '⣿⡷\n⢿⣿' },
  shade: { name: 'Shade', sample: '▓▒\n█▓' },
  hash: { name: 'Hash', sample: '##\n##' },
  bracket: { name: 'Bracket', sample: '[]\n[]' },
  binary: { name: 'Binary', sample: '10\n01' },
  at: { name: 'At sign', sample: '@@\n@@' },
  star: { name: 'Star', sample: '**\n**' },
  plus: { name: 'Plus', sample: '++\n++' },
  words: { name: 'Your words', sample: 'ab\ncd' },
} as const
export type Fill = keyof typeof FILLS
export const FILL_IDS = Object.keys(FILLS) as Fill[]
export const FORMATS = { plain: 'Plain', readme: 'README', block: '/* */', hash: '# #' } as const
export type Format = keyof typeof FORMATS
export const MAX_BANNER = 40

/** Coverage from 0 to 1, two samples across and four down for every character. */
type Mask = { columns: number; rows: number; cover: Float32Array }
const ACROSS = 2, DOWN = 4

const newMask = (columns: number, rows: number): Mask => ({ columns, rows, cover: new Float32Array(columns * ACROSS * rows * DOWN) })

function classicMask(text: string): Mask {
  const lines = text.toUpperCase().split('\n').flatMap(line => {
    const wrapped = ['']
    for (const word of line.split(' ')) {
      const last = wrapped[wrapped.length - 1]
      if (last && last.length + word.length + 1 > 12) wrapped.push(word)
      else wrapped[wrapped.length - 1] = last ? `${last} ${word}` : word
    }
    return wrapped
  })
  const longest = Math.max(1, ...lines.map(line => [...line].length))
  const mask = newMask(longest * 12, lines.length * 8)
  const width = mask.columns * ACROSS
  lines.forEach((line, lineIndex) => [...line].forEach((character, index) => {
    (CLASSIC[character] ?? CLASSIC['?']).forEach((bits, row) => [...bits].forEach((bit, column) => {
      if (bit !== '1') return
      const x = (index * 12 + column * 2) * ACROSS, y = (lineIndex * 8 + row) * DOWN
      for (let dy = 0; dy < DOWN; dy++) mask.cover.fill(1, (y + dy) * width + x, (y + dy) * width + x + 2 * ACROSS)
    }))
  }))
  return mask
}

function fontMask(text: string, face: FontId, columns: number): Mask {
  const OVER = 3
  // Characters are twice as tall as they are wide, so samples come out square.
  const aspect = 3.4
  const rows = Math.round(columns / 2 / aspect)
  const mask = newMask(columns, rows)
  const width = columns * ACROSS, height = rows * DOWN
  const room = width / height
  const alpha = rasterize(layoutText(text, face, room, { top: 0.01, right: 0.01, bottom: 0.01, left: 0.01 }), face, width * OVER, height * OVER)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      for (let dy = 0; dy < OVER; dy++) for (let dx = 0; dx < OVER; dx++) sum += alpha[(y * OVER + dy) * width * OVER + x * OVER + dx]
      mask.cover[y * width + x] = sum / (OVER * OVER * 255)
    }
  }
  return mask
}

/** Quarter blocks, indexed by which corners are filled: top left 1, top right 2, bottom left 4, bottom right 8. */
const QUARTERS = [...' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█']
const DOTS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]]
const PAIRS: Partial<Record<Fill, string>> = { hash: '##', bracket: '[]', at: '@@', star: '**', plus: '++' }
const SHADOWS: Record<Fill, string> = { block: '░', braille: '⠂', shade: '░', hash: '.', bracket: '.', binary: '.', at: '.', star: '.', plus: '-', words: '.' }

export function renderBanner({ text, face, fill, shadow, columns }: { text: string; face: Face; fill: Fill; shadow: boolean; columns: number }) {
  const source = text.trim() || 'hello'
  const mask = face === 'classic' ? classicMask(source) : fontMask(source, face, columns)
  const width = mask.columns * ACROSS
  const at = (column: number, row: number, x: number, y: number) => mask.cover[(row * DOWN + y) * width + column * ACROSS + x]
  const average = (column: number, row: number) => {
    if (column < 0 || row < 0) return 0
    let sum = 0
    for (let y = 0; y < DOWN; y++) for (let x = 0; x < ACROSS; x++) sum += at(column, row, x, y)
    return sum / (ACROSS * DOWN)
  }
  const letters = [...source.replace(/\s+/g, '')]
  let used = 0
  const lines: string[] = []
  for (let row = 0; row < mask.rows; row++) {
    let line = ''
    for (let column = 0; column < mask.columns; column++) {
      const cover = average(column, row)
      let glyph = ' '
      if (fill === 'block') {
        const corner = (x: number, y: number) => at(column, row, x, y) + at(column, row, x, y + 1) > 1
        glyph = QUARTERS[Number(corner(0, 0)) + Number(corner(1, 0)) * 2 + Number(corner(0, 2)) * 4 + Number(corner(1, 2)) * 8]
      } else if (fill === 'braille') {
        let dots = 0
        for (let y = 0; y < DOWN; y++) for (let x = 0; x < ACROSS; x++) if (at(column, row, x, y) > 0.5) dots |= DOTS[y][x]
        if (dots) glyph = String.fromCodePoint(0x2800 + dots)
      } else if (fill === 'shade') glyph = ' ░▒▓█'[Math.min(4, Math.round(cover * 4))]
      else if (cover > 0.42) {
        if (fill === 'binary') glyph = Math.sin(column * 127.1 + row * 311.7) * 43758.5 % 1 > 0 ? '1' : '0'
        else if (fill === 'words') glyph = letters[used++ % letters.length]
        else glyph = PAIRS[fill]![column % 2]
      }
      if (glyph === ' ' && shadow && average(column - 2, row - 1) > 0.42) glyph = SHADOWS[fill]
      line += glyph
    }
    lines.push(line.trimEnd())
  }
  while (lines.length > 1 && !lines[0]) lines.shift()
  while (lines.length > 1 && !lines[lines.length - 1]) lines.pop()
  const indent = Math.min(...lines.filter(Boolean).map(line => line.search(/\S/)))
  return lines.map(line => line.slice(Number.isFinite(indent) ? indent : 0))
}

export function wrapBanner(lines: string[], format: Format) {
  const body = lines.join('\n')
  if (format === 'readme') return `\`\`\`\n${body}\n\`\`\`\n`
  if (format === 'block') return `/*\n${body}\n*/\n`
  if (format === 'hash') return `${lines.map(line => `# ${line}`.trimEnd()).join('\n')}\n`
  return `${body}\n`
}
