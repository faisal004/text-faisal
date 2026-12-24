import type { Design } from './design'
import type { FieldRequest, FieldResponse } from './field.worker'
import { FONTS } from './fonts'
import { layoutText, rasterize, type Insets, type Layout } from './layout'

export type Field = Omit<FieldResponse, 'id'> & { layout: Layout; aspect: number }

let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, (response: FieldResponse) => void>()

function ask(request: Omit<FieldRequest, 'id'>) {
  if (!worker) {
    worker = new Worker(new URL('./field.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<FieldResponse>) => {
      waiting.get(event.data.id)?.(event.data)
      waiting.delete(event.data.id)
    }
  }
  const id = nextId++
  return new Promise<FieldResponse>(resolve => {
    waiting.set(id, resolve)
    worker!.postMessage({ ...request, id }, [request.alpha.buffer])
  })
}

export const loadFont = (font: Design['font'], text: string) =>
  document.fonts.load(`${FONTS[font].weight} 100px ${FONTS[font].family}`, text || 'a').then(() => undefined, () => undefined)

type Shape = Pick<Design, 'text' | 'font' | 'weight'>

export async function buildField({ text, font, weight }: Shape, aspect: number, insets: Insets, longest = 1400): Promise<Field> {
  await loadFont(font, text)
  const height = Math.round(aspect > 1 ? longest / aspect : longest) & ~1
  const width = Math.round(height * aspect) & ~1
  const layout = layoutText(text, font, aspect, insets)
  // Halfway is the font as drawn. Growth follows the size of the letters, so a long sentence doesn't clog up.
  const grow = ((weight - 50) / 50) * layout.size * (weight > 50 ? 0.05 : 0.028)
  const response = await ask({ alpha: rasterize(layout, font, width, height), width, height, weight: grow })
  return { ...response, layout, aspect }
}
