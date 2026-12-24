export type Stop = { id: number; color: string; at: number }
export type Shape = 'linear' | 'radial' | 'conic'
export type Blend = 'srgb' | 'oklch'
export type Gradient = { stops: Stop[]; angle: number; shape: Shape; blend: Blend; turning: boolean }

export const MIN_STOPS = 2
export const MAX_STOPS = 6

/** `light` is for light pages, `dark` for dark ones. */
export const PRESETS: { name: string; light: string[]; dark: string[] }[] = [
  { name: 'Infrared', light: ['#c026d3', '#f43f5e', '#fb923c'], dark: ['#e879f9', '#fb7185', '#fcd34d'] },
  { name: 'Signal', light: ['#4d7c0f', '#10b981', '#0891b2'], dark: ['#bef264', '#6ee7b7', '#67e8f9'] },
  { name: 'Cobalt', light: ['#1d4ed8', '#4f46e5', '#8b5cf6'], dark: ['#7dd3fc', '#a5b4fc', '#c4b5fd'] },
  { name: 'Solar', light: ['#d97706', '#f97316', '#f43f5e'], dark: ['#fde047', '#fdba74', '#fda4af'] },
  { name: 'Ultraviolet', light: ['#6d28d9', '#9333ea', '#ec4899'], dark: ['#c4b5fd', '#d8b4fe', '#f9a8d4'] },
  { name: 'Graphite', light: ['#09090b', '#52525b', '#a1a1aa'], dark: ['#fafaf9', '#d6d3d1', '#78716c'] },
  { name: 'Lagoon', light: ['#0f766e', '#0284c7', '#1e3a8a'], dark: ['#5eead4', '#38bdf8', '#818cf8'] },
  { name: 'Ember', light: ['#7f1d1d', '#dc2626', '#f59e0b'], dark: ['#ef4444', '#fb923c', '#fef08a'] },
  { name: 'Orchard', light: ['#be123c', '#ea580c', '#65a30d'], dark: ['#fb7185', '#fdba74', '#bef264'] },
  { name: 'Spectrum', light: ['#e11d48', '#ea8a00', '#16a34a', '#0284c7', '#7c3aed'], dark: ['#fb7185', '#fcd34d', '#86efac', '#7dd3fc', '#c4b5fd'] },
]

let nextId = 0
export const spread = (colors: string[]): Stop[] => colors.map((color, index) => ({ id: nextId++, color, at: Math.round((index / (colors.length - 1)) * 100) }))
export const newStop = (color: string, at: number): Stop => ({ id: nextId++, color, at })

const sorted = (stops: Stop[]) => [...stops].sort((a, b) => a.at - b.at)
const list = (stops: Stop[]) => sorted(stops).map(stop => `${stop.color} ${stop.at}%`).join(', ')

/** Meets its own start, so a full turn has no seam. */
const loop = (stops: Stop[]) => {
  const there = sorted(stops)
  return [...there.map(stop => ({ ...stop, at: stop.at / 2 })), ...there.toReversed().map(stop => ({ ...stop, at: 100 - stop.at / 2 }))]
}

export function toImage({ stops, angle, shape, blend, turning }: Gradient) {
  const space = blend === 'oklch' ? 'in oklch' : ''
  const turn = turning ? 'var(--turn)' : `${angle}deg`
  const start = { linear: `${turn} ${space}`, radial: `circle at 50% 50% ${space}`, conic: `from ${turn} at 50% 50% ${space}` }[shape].trim()
  return `${shape}-gradient(${start}, ${list(shape === 'conic' ? loop(stops) : stops)})`
}

/** The color a plain gradient shows at a point, for a stop dropped there. */
export function colorAt(stops: Stop[], at: number) {
  const line = sorted(stops)
  const after = line.findIndex(stop => stop.at >= at)
  if (after <= 0) return (after === 0 ? line[0] : line[line.length - 1]).color
  const from = line[after - 1], to = line[after]
  const mix = to.at === from.at ? 0 : (at - from.at) / (to.at - from.at)
  return `#${[1, 3, 5].map(index => {
    const a = parseInt(from.color.slice(index, index + 2), 16), b = parseInt(to.color.slice(index, index + 2), 16)
    return Math.round(a + (b - a) * mix).toString(16).padStart(2, '0')
  }).join('')}`
}

const turnRules = (angle: number) => `@property --turn {
  syntax: "<angle>";
  inherits: false;
  initial-value: ${angle}deg;
}
@keyframes turn {
  to { --turn: ${angle + 360}deg; }
}`

export function toCss(gradient: Gradient) {
  const rule = `.gradient-text {
  background-image: ${toImage(gradient)};
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;${gradient.turning ? '\n  animation: turn 8s linear infinite;' : ''}
}`
  return gradient.turning ? `${turnRules(gradient.angle)}\n${rule}\n` : `${rule}\n`
}

const NAMED: Record<number, string> = { 0: 't', 45: 'tr', 90: 'r', 135: 'br', 180: 'b', 225: 'bl', 270: 'l', 315: 'tl' }

/** Tailwind 4 classes. Anything its own utilities can't say goes in as one arbitrary value. */
export function toTailwind(gradient: Gradient) {
  const { stops, angle, shape, blend, turning } = gradient
  const line = sorted(stops)
  const base = 'bg-clip-text text-transparent'
  if (shape === 'linear' && !turning && line.length <= 3) {
    const direction = NAMED[angle % 360] ? `bg-linear-to-${NAMED[angle % 360]}` : `bg-linear-${angle}`
    const names = line.length === 3 ? ['from', 'via', 'to'] : ['from', 'to']
    return `${base} ${direction}/${blend} ${line.map((stop, index) => `${names[index]}-[${stop.color}] ${names[index]}-${stop.at}%`).join(' ')}`
  }
  const classes = `${base} bg-[${toImage(gradient).replace(/, /g, ',').replace(/ /g, '_')}]`
  return turning ? `${classes} animate-[turn_8s_linear_infinite]\n\n/* Add this to your CSS */\n${turnRules(angle)}\n` : classes
}

const any = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]

export const randomLook = (not: number | null): { index: number; angle: number; shape: Shape } => ({
  index: any(PRESETS.map((_, index) => index).filter(index => index !== not)),
  angle: any(Array.from({ length: 24 }, (_, step) => step * 15)),
  shape: any(['linear', 'linear', 'radial', 'conic']),
})
