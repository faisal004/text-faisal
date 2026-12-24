import { FONT_IDS, type FontId } from './fonts'
import { MATERIAL_IDS, MATERIALS, type Colors, type Look, type MaterialId } from './materials'

export const MOTIONS = ['still', 'wave', 'wobble', 'melt'] as const
export type Motion = (typeof MOTIONS)[number]

export type Design = Look & {
  text: string
  font: FontId
  material: MaterialId
  weight: number
  motion: Motion
  /** Lamp position, 0–1 across and down the artboard. */
  light: { x: number; y: number }
}

export const MAX_TEXT = 80

const lookOf = ({ colors, puff, a, b }: Look): Look => ({ colors, puff, a, b })
export const defaultLook = (material: MaterialId) => lookOf(MATERIALS[material])
export const lookFrom = (design: Design) => lookOf(design)

export const STARTER: Design = {
  text: 'touch this',
  font: 'bagel',
  material: 'chrome',
  weight: 50,
  motion: 'wobble',
  light: { x: 0.13, y: 0.22 },
  ...defaultLook('chrome'),
}

const pick = <T,>(items: readonly T[], not?: T) => {
  const rest = items.filter(item => item !== not)
  return rest[Math.floor(Math.random() * rest.length)]
}

/** A new look for the same words. */
export function shuffle(current: Design): Design {
  const material = pick(MATERIAL_IDS, current.material)
  const base = MATERIALS[material]
  const near = (value: number, spread: number) => Math.round(Math.min(100, Math.max(0, value + (Math.random() - 0.5) * spread)))
  return {
    ...current,
    material,
    font: pick(FONT_IDS, current.font),
    motion: pick(MOTIONS),
    colors: pick(base.colorways),
    puff: near(base.puff, 30),
    a: near(base.a, 50),
    b: near(base.b, 50),
    weight: near(50, 40),
    light: { x: 0.12 + Math.random() * 0.76, y: 0.06 + Math.random() * 0.2 },
  }
}

const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const decode = (code: string) => new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0)))

export const toHash = (design: Design) => `#d=${encode(JSON.stringify([
  1, design.text, design.font, design.material, design.colors, design.weight, design.puff, design.a, design.b, design.motion,
  Math.round(design.light.x * 100), Math.round(design.light.y * 100),
]))}`

/** Links are written by strangers, so every value is checked before it is used. */
export function fromHash(hash: string): Design | null {
  const code = /^#d=([\w-]+)$/.exec(hash)?.[1]
  if (!code) return null
  try {
    const data: unknown = JSON.parse(decode(code))
    if (!Array.isArray(data) || data[0] !== 1) return null
    const [, text, font, material, colors, weight, puff, a, b, motion, x, y] = data
    if (typeof text !== 'string' || !FONT_IDS.includes(font) || !MATERIAL_IDS.includes(material) || !MOTIONS.includes(motion)) return null
    if (!Array.isArray(colors) || colors.length !== 3 || !colors.every(color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color))) return null
    const amounts = [weight, puff, a, b, x, y]
    if (!amounts.every(value => typeof value === 'number' && value >= 0 && value <= 100)) return null
    return { text: text.slice(0, MAX_TEXT), font, material, colors: colors as Colors, weight, puff, a, b, motion, light: { x: x / 100, y: y / 100 } }
  } catch {
    return null
  }
}

export type RGB = [number, number, number]
export const toLinear = (hex: string) => [1, 3, 5].map(at => (parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2) as RGB

/** True when dark ink reads better than white on this colour. */
export const isLight = (hex: string) => {
  const [r, g, b] = toLinear(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2
}
