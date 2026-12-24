export const MATERIAL_IDS = ['chrome', 'balloon', 'glass', 'neon', 'thread', 'fur', 'foil', 'magma', 'print', 'ascii'] as const
export type MaterialId = (typeof MATERIAL_IDS)[number]

/** Ground, body, accent. */
export type Colors = [string, string, string]

export type Look = {
  colors: Colors
  /** All sliders run 0–100. */
  puff: number
  a: number
  b: number
}

export type Material = Look & {
  name: string
  /** What the two material-specific sliders do. */
  aName: string
  bName: string
  colorNames: [string, string, string]
  colorways: Colors[]
  /** Whether moving the lamp changes anything. */
  lit: boolean
}

const define = (material: Omit<Material, 'colors'>): Material => ({ ...material, colors: material.colorways[0] })

export const MATERIALS: Record<MaterialId, Material> = {
  chrome: define({
    name: 'Chrome', aName: 'Ripple', bName: 'Tint', puff: 62, a: 30, b: 25, lit: true,
    colorNames: ['Ground', 'Metal', 'Reflection'],
    colorways: [['#e8421c', '#ffffff', '#ffb396'], ['#15161a', '#ffffff', '#7488ff'], ['#c3ccd6', '#ffffff', '#5d7390'], ['#173a2c', '#ffd98a', '#d99b3a'], ['#f2b4cd', '#ffffff', '#d4387a']],
  }),
  balloon: define({
    name: 'Balloon', aName: 'Puckers', bName: 'Gloss', puff: 78, a: 45, b: 70, lit: true,
    colorNames: ['Ground', 'Top', 'Bottom'],
    colorways: [['#ffcf3d', '#ff3d6e', '#ff6a2b'], ['#bfe0ff', '#2f6bff', '#7a4dff'], ['#ff8fb4', '#e3122f', '#ff4a3d'], ['#e9e2d4', '#12a573', '#0c7fa0'], ['#2b1a4d', '#ff7bd0', '#8f5bff']],
  }),
  glass: define({
    name: 'Glass', aName: 'Bend', bName: 'Prism', puff: 70, a: 60, b: 55, lit: true,
    colorNames: ['Ground', 'First light', 'Second light'],
    colorways: [['#f0e9df', '#ff5a36', '#3557ff'], ['#0f1a2e', '#27c7ff', '#ff4fa0'], ['#d9ecdf', '#12a065', '#ffc02e'], ['#2a0f1f', '#ff7a3d', '#ff2f6d'], ['#e4e6ff', '#7a55ff', '#25c4c0']],
  }),
  neon: define({
    name: 'Neon', aName: 'Glow', bName: 'Flicker', puff: 50, a: 60, b: 25, lit: false,
    colorNames: ['Tiles', 'Tube', 'Outline'],
    colorways: [['#1d4a48', '#ff3f6e', '#4fe9d2'], ['#3a2352', '#ffb02e', '#ff4fd0'], ['#22324f', '#58c8ff', '#ff6a4d'], ['#4a2020', '#ff5630', '#ffd27a'], ['#2c2c2e', '#f5f0e2', '#7dff8a']],
  }),
  thread: define({
    name: 'Thread', aName: 'Gauge', bName: 'Sheen', puff: 45, a: 45, b: 55, lit: true,
    colorNames: ['Cloth', 'Fill', 'Border'],
    colorways: [['#2a4675', '#f7c548', '#e64a2e'], ['#e9dfca', '#c8322b', '#1f3a5c'], ['#1f4a38', '#f3e7cf', '#ef8aa8'], ['#d96f86', '#fff3e2', '#7b1f3f'], ['#26252a', '#8fd3ff', '#f5f5f5']],
  }),
  fur: define({
    name: 'Fur', aName: 'Length', bName: 'Curl', puff: 60, a: 55, b: 45, lit: true,
    colorNames: ['Ground', 'Roots', 'Tips'],
    colorways: [['#f7b9cb', '#b3123f', '#ff5a7d'], ['#cfe6b8', '#1f5a2b', '#8fd14a'], ['#2f3df0', '#d97a00', '#ffe08a'], ['#e8dccb', '#5a3018', '#d99a5b'], ['#1c1b22', '#5b3fd6', '#c9b8ff']],
  }),
  foil: define({
    name: 'Sticker', aName: 'Shimmer', bName: 'Border', puff: 30, a: 70, b: 50, lit: true,
    colorNames: ['Ground', 'Foil', 'Border'],
    colorways: [['#7657f5', '#dfe6ff', '#ffffff'], ['#f45b2a', '#fff0d8', '#ffffff'], ['#1d6b52', '#e4ffe9', '#fff7e0'], ['#f5d6e4', '#ff9cc8', '#ffffff'], ['#1d1d22', '#cfd4e6', '#f4f4f0']],
  }),
  magma: define({
    name: 'Magma', aName: 'Heat', bName: 'Cracks', puff: 60, a: 55, b: 50, lit: true,
    colorNames: ['Ground', 'Lava', 'Core'],
    colorways: [['#231512', '#ff4a12', '#ffd56b'], ['#0f1b2a', '#1f8bff', '#b8f3ff'], ['#14210f', '#5fd01e', '#f0ff8a'], ['#24102a', '#d82bff', '#ffc0f4'], ['#2b2320', '#ff2d3d', '#ffb199']],
  }),
  print: define({
    name: 'Print', aName: 'Dot size', bName: 'Misprint', puff: 65, a: 40, b: 40, lit: true,
    colorNames: ['Paper', 'First ink', 'Second ink'],
    colorways: [['#f2ebda', '#ff5468', '#1f5ed8'], ['#f6e9ec', '#ff8a1f', '#5a35c8'], ['#eaf0e4', '#ffc414', '#0f8a6a'], ['#efe6d8', '#1d1d1d', '#e4371f'], ['#fbe36a', '#ff4f9a', '#1c6fd0']],
  }),
  ascii: define({
    name: 'ASCII', aName: 'Size', bName: 'Scramble', puff: 80, a: 24, b: 15, lit: true,
    colorNames: ['Ground', 'Characters', 'Highlights'],
    colorways: [['#2430e8', '#c6ccff', '#ffffff'], ['#f3efe6', '#26221c', '#d5381b'], ['#141414', '#b7b2a6', '#d4ff1f'], ['#ff6f3c', '#43140a', '#fff3da'], ['#0f3b34', '#7fd8b4', '#fff2a8']],
  }),
}
