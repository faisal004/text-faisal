import type { MaterialId } from '@/lib/type/materials'

/** Things the drawing loop shares with the controls. Plain values, because they change every frame and nothing re-renders. */
export const live = {
  time: 0,
  aspect: 1.6,
  thumbs: new Map<MaterialId, CanvasRenderingContext2D>(),
  staleThumbs: new Set<MaterialId>(),
  hovered: null as MaterialId | null,
  /** Where the next material spreads from, in pixels on the page. */
  origin: null as { x: number; y: number } | null,
}
