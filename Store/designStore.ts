import { create } from 'zustand'
import { defaultLook, lookFrom, STARTER, type Design } from '@/lib/type/design'
import type { Look, MaterialId } from '@/lib/type/materials'

type DesignState = {
  design: Design
  /** What each material looked like when you last left it. */
  looks: Partial<Record<MaterialId, Look>>
  past: Design[]
  future: Design[]
  bare: boolean
  change: (patch: Partial<Design>) => void
  useMaterial: (material: MaterialId) => void
  undo: () => void
  redo: () => void
}

const LIMIT = 100
const PAUSE = 700
let lastKeys = ''
let lastTime = 0

export const useDesignStore = create<DesignState>((set, get) => ({
  design: STARTER,
  looks: {},
  past: [],
  future: [],
  bare: false,
  change: patch => set(state => {
    // Dragging a slider or typing a word is one step back, not fifty.
    const keys = Object.keys(patch).sort().join()
    const now = Date.now()
    const same = keys === lastKeys && now - lastTime < PAUSE
    lastKeys = keys
    lastTime = now
    return {
      design: { ...state.design, ...patch },
      past: same ? state.past : [...state.past, state.design].slice(-LIMIT),
      future: [],
    }
  }),
  useMaterial: material => {
    const { design, looks, change } = get()
    if (material === design.material) return
    set({ looks: { ...looks, [design.material]: lookFrom(design) } })
    change({ material, ...(looks[material] ?? defaultLook(material)) })
  },
  undo: () => set(({ past, future, design }) => {
    lastKeys = ''
    return past.length ? { design: past[past.length - 1], past: past.slice(0, -1), future: [design, ...future] } : {}
  }),
  redo: () => set(({ past, future, design }) => {
    lastKeys = ''
    return future.length ? { design: future[0], past: [...past, design], future: future.slice(1) } : {}
  }),
}))
