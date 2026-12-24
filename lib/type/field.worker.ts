/**
 * Turns flat letters into a shape with depth. Two numbers per pixel:
 *  - distance to the edge of the letter, positive inside
 *  - the height a membrane stretched over the outline reaches when it is blown up from below (Poisson's
 *    equation), which is what makes the letters look inflated and not bevelled
 */
export type FieldRequest = { id: number; alpha: Uint8Array; width: number; height: number; weight: number }
export type FieldResponse = { id: number; data: Float32Array; width: number; height: number; stroke: number }

const FAR = 1e12

/** Felzenszwalb & Huttenlocher's distance transform, in place, one row or column at a time. */
function transform(grid: Float64Array, offset: number, stride: number, length: number, f: Float64Array, v: Uint32Array, z: Float64Array) {
  v[0] = 0
  z[0] = -FAR
  z[1] = FAR
  f[0] = grid[offset]
  for (let q = 1, k = 0, s = 0; q < length; q++) {
    f[q] = grid[offset + q * stride]
    const q2 = q * q
    do {
      const r = v[k]
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = FAR
  }
  for (let q = 0, k = 0; q < length; q++) {
    while (z[k + 1] < q) k++
    const r = v[k]
    grid[offset + q * stride] = f[r] + (q - r) * (q - r)
  }
}

function distances(alpha: Uint8Array, width: number, height: number) {
  const outer = new Float64Array(width * height)
  const inner = new Float64Array(width * height)
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i] / 255
    const edge = 0.5 - a
    outer[i] = a === 1 ? 0 : a === 0 ? FAR : edge > 0 ? edge * edge : 0
    inner[i] = a === 1 ? FAR : a === 0 ? 0 : edge < 0 ? edge * edge : 0
  }
  const size = Math.max(width, height)
  const f = new Float64Array(size), v = new Uint32Array(size), z = new Float64Array(size + 1)
  for (const grid of [outer, inner]) {
    for (let x = 0; x < width; x++) transform(grid, x, width, height, f, v, z)
    for (let y = 0; y < height; y++) transform(grid, y * width, 1, width, f, v, z)
  }
  const result = new Float32Array(width * height)
  for (let i = 0; i < result.length; i++) result[i] = Math.max(-size, Math.min(size, Math.sqrt(inner[i]) - Math.sqrt(outer[i])))
  return result
}

/** Solves for the membrane at half size; it is smooth, so nothing is lost. */
function inflate(distance: Float32Array, width: number, height: number) {
  const w = width >> 1, h = height >> 1
  const cells: number[] = []
  const u = new Float32Array(w * h)
  let deepest = 1
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * 2 * width + x * 2
      const d = (distance[i] + distance[i + 1] + distance[i + width] + distance[i + width + 1]) / 8
      if (d <= 0) continue
      cells.push(y * w + x)
      u[y * w + x] = d
      if (d > deepest) deepest = d
    }
  }
  // Close to the answer for a stroke of even width, so few passes are needed.
  for (const i of cells) u[i] = u[i] * (deepest - u[i] / 2)
  const relax = 2 / (1 + Math.sin(Math.PI / (2 * deepest + 2)))
  const passes = Math.round(Math.min(220, Math.max(40, deepest * 3)))
  for (let pass = 0; pass < passes; pass++) {
    for (let c = 0; c < cells.length; c++) {
      const i = cells[c]
      u[i] += relax * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 1) / 4 - u[i])
    }
  }
  return { u, w, h }
}

function solve({ alpha, width, height, weight }: FieldRequest) {
  const distance = distances(alpha, width, height)
  let total = 0, inside = 0
  for (let i = 0; i < distance.length; i++) {
    distance[i] += weight * height
    if (distance[i] > 0) { total += distance[i]; inside++ }
  }
  const { u, w, h } = inflate(distance, width, height)
  const rise = new Float32Array(width * height)
  const sample = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(w - 1.001, x)), cy = Math.max(0, Math.min(h - 1.001, y))
    const ix = cx | 0, iy = cy | 0, fx = cx - ix, fy = cy - iy, i = iy * w + ix
    return (u[i] * (1 - fx) + u[i + 1] * fx) * (1 - fy) + (u[i + w] * (1 - fx) + u[i + w + 1] * fx) * fy
  }
  const RIM = 5
  const at = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(width - 1.001, x)), cy = Math.max(0, Math.min(height - 1.001, y))
    const ix = cx | 0, iy = cy | 0, fx = cx - ix, fy = cy - iy, i = iy * width + ix
    return (distance[i] * (1 - fx) + distance[i + 1] * fx) * (1 - fy) + (distance[i + width] * (1 - fx) + distance[i + width + 1] * fx) * fy
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const d = distance[i]
      if (d < -RIM) { rise[i] = d * 2; continue }
      if (d >= RIM) { rise[i] = sample((x - 0.5) / 2, (y - 0.5) / 2) * 4; continue }
      // The half-size solution is a staircase at the rim. Step inwards for its slope and draw a straight line to the true edge.
      const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1)
      const length = Math.hypot(gx, gy) || 1
      const step = RIM + 1 - d
      const px = x + (gx / length) * step, py = y + (gy / length) * step
      const depth = Math.max(1, at(px, py))
      rise[i] = (sample((px - 0.5) / 2, (py - 0.5) / 2) * 4 * d) / depth
    }
  }
  const data = new Float32Array(width * height * 2)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      let sum = 0
      if (x > 0 && y > 0 && x < width - 1 && y < height - 1 && distance[i] > -RIM) {
        sum = (rise[i] * 4 + (rise[i - 1] + rise[i + 1] + rise[i - width] + rise[i + width]) * 2 + rise[i - width - 1] + rise[i - width + 1] + rise[i + width - 1] + rise[i + width + 1]) / 16
      } else sum = rise[i]
      data[i * 2] = distance[i] / height
      data[i * 2 + 1] = sum / (height * height)
    }
  }
  // Half the width of a typical stroke: the average depth inside an even stroke is half of that again.
  return { data, stroke: inside ? (2 * total) / inside / height : 0.05 }
}

self.onmessage = (event: MessageEvent<FieldRequest>) => {
  const { id, width, height } = event.data
  const response: FieldResponse = { id, width, height, ...solve(event.data) }
  ;(self as unknown as Worker).postMessage(response, [response.data.buffer])
}
