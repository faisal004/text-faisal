import { Anton, Bagel_Fat_One, Caprasimo, Instrument_Sans, Pacifico, Pixelify_Sans, Unbounded, UnifrakturCook } from 'next/font/google'
import localFont from 'next/font/local'

const cal = localFont({ src: '../../public/CalSans-SemiBold.otf', display: 'swap' })
const anton = Anton({ weight: '400', subsets: ['latin'], preload: false })
const bagel = Bagel_Fat_One({ weight: '400', subsets: ['latin'], preload: false })
const caprasimo = Caprasimo({ weight: '400', subsets: ['latin'], preload: false })
const pacifico = Pacifico({ weight: '400', subsets: ['latin'], preload: false })
const unbounded = Unbounded({ weight: '800', subsets: ['latin'], preload: false })
const fraktur = UnifrakturCook({ weight: '700', subsets: ['latin'], preload: false })
const pixelify = Pixelify_Sans({ weight: '700', subsets: ['latin'], preload: false })

export const interfaceFont = Instrument_Sans({ subsets: ['latin'], variable: '--font-interface' })

export const FONT_IDS = ['bagel', 'cal', 'anton', 'caprasimo', 'unbounded', 'pacifico', 'fraktur', 'pixel'] as const
export type FontId = (typeof FONT_IDS)[number]

export const FONTS: Record<FontId, { name: string; family: string; weight: number }> = {
  bagel: { name: 'Bagel', family: bagel.style.fontFamily, weight: 400 },
  cal: { name: 'Cal Sans', family: cal.style.fontFamily, weight: 400 },
  anton: { name: 'Anton', family: anton.style.fontFamily, weight: 400 },
  caprasimo: { name: 'Caprasimo', family: caprasimo.style.fontFamily, weight: 400 },
  unbounded: { name: 'Unbounded', family: unbounded.style.fontFamily, weight: 800 },
  pacifico: { name: 'Pacifico', family: pacifico.style.fontFamily, weight: 400 },
  fraktur: { name: 'Fraktur', family: fraktur.style.fontFamily, weight: 700 },
  pixel: { name: 'Pixelify', family: pixelify.style.fontFamily, weight: 700 },
}
