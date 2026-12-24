import { MOTIONS, toLinear, type Design, type RGB } from './design'
import type { Field } from './field'
import type { MaterialId } from './materials'
import { JELLY, materialShader, MORPH, VERTEX } from './shaders'

type Program = { program: WebGLProgram; checked: boolean; at: (name: string) => WebGLUniformLocation | null }
type Target = { texture: WebGLTexture; buffer: WebGLFramebuffer }
/** A design as it looks this instant: while colours ease from one to the next they are numbers, not hex. */
export type Drawn = Omit<Design, 'colors'> & { colors: readonly (string | RGB)[] }
type Reveal = { x: number; y: number; radius: number; seed: number }
type View = { x?: number; y?: number; width: number; height: number; transparent?: boolean; reveal?: Reveal; still?: boolean }

const GRID_ROWS = 128
const SETTLE_SECONDS = 0.7
/** Dark to bright. The same ramp makes the picture and the text you copy. */
export const RAMP = ' .:-=+*o#%@'
const GLYPH = { width: 48, height: 80 }

export class Engine {
  private gl: WebGL2RenderingContext
  private programs = new Map<MaterialId, Program>()
  private morphing: Program | null = null
  private jelly: Program | null = null
  private canRender: boolean
  /** 16-bit slopes leave visible grain in sharp reflections, so shapes are kept in 32 where the device can. */
  private shapeFormat: number
  private parallel: { COMPLETION_STATUS_KHR: number } | null
  private field: Field | null = null
  private shapes: [Target, Target] | null = null
  private newest: WebGLTexture | null = null
  private settling = 0
  private stroke = 0.05
  private push: [Target, Target] | null = null
  private pushSize = { width: 0, height: GRID_ROWS }
  private spare = 0
  private thumb: { field: Field; texture: WebGLTexture } | null = null
  private flat: WebGLTexture
  private glyphs: WebGLTexture

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL2 is not available')
    this.gl = gl
    this.canRender = Boolean(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'))
    this.shapeFormat = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear') ? gl.RG32F : gl.RG16F
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    this.flat = this.texture(gl.RGBA16F, 1, 1, gl.RGBA, new Float32Array(4))
    this.glyphs = this.makeGlyphs()
  }

  get current() { return this.field }

  /** Starts a build. The driver may finish it in the background, so its status isn't asked for here. */
  private build(fragment: string): Program {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    const places = new Map<string, WebGLUniformLocation | null>()
    return {
      program,
      checked: false,
      at: name => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
        return places.get(name)!
      },
    }
  }

  private use(built: Program) {
    const { gl } = this
    if (!built.checked) {
      built.checked = true
      if (!gl.getProgramParameter(built.program, gl.LINK_STATUS) && !gl.isContextLost()) {
        const logs = gl.getAttachedShaders(built.program)!.map(shader => gl.getShaderInfoLog(shader)).join('\n')
        console.error(`Shader failed: ${gl.getProgramInfoLog(built.program)}\n${logs}`)
      }
    }
    gl.useProgram(built.program)
  }

  prepare(material: MaterialId) {
    let built = this.programs.get(material)
    if (!built) this.programs.set(material, (built = this.build(materialShader(material))))
    return built
  }

  /** Whether drawing this material now would be free of a compile pause. */
  isReady(material: MaterialId) {
    const built = this.programs.get(material)
    if (!built) return false
    return built.checked || !this.parallel || Boolean(this.gl.getProgramParameter(built.program, this.parallel.COMPLETION_STATUS_KHR))
  }

  private texture(internal: number, width: number, height: number, format: number, data: Float32Array | null) {
    const { gl } = this
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, gl.FLOAT, data)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  private target(internal: number, width: number, height: number, format: number, data: Float32Array | null): Target {
    const { gl } = this
    const texture = this.texture(internal, width, height, format, data)
    const buffer = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { texture, buffer }
  }

  private drop(targets: Target[] | null) {
    targets?.forEach(({ texture, buffer }) => { this.gl.deleteTexture(texture); this.gl.deleteFramebuffer(buffer) })
  }

  private makeGlyphs() {
    const { gl } = this
    const canvas = document.createElement('canvas')
    canvas.width = GLYPH.width * RAMP.length
    canvas.height = GLYPH.height
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.font = `700 ${GLYPH.height * 0.86}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ;[...RAMP].forEach((glyph, index) => ctx.fillText(glyph, (index + 0.5) * GLYPH.width, GLYPH.height * 0.52))
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  /** New letters. They grow out of the old ones unless `instant`. */
  setField(field: Field, instant = false) {
    const { gl } = this
    const resized = !this.field || this.field.width !== field.width || this.field.height !== field.height
    const first = !this.field
    this.field = field
    if (this.newest) gl.deleteTexture(this.newest)
    this.newest = this.texture(this.shapeFormat, field.width, field.height, gl.RG, field.data)
    if (!this.canRender) { this.stroke = field.stroke; return }
    if (resized) {
      this.drop(this.shapes)
      let seed: Float32Array | null = null
      if (first && !instant) {
        // The first words swell up from their own skeleton.
        seed = field.data.slice()
        for (let i = 0; i < seed.length; i += 2) { seed[i] -= field.stroke * 1.3; seed[i + 1] = seed[i + 1] * 0.2 - 0.001 }
      }
      this.shapes = [0, 1].map(() => this.target(this.shapeFormat, field.width, field.height, gl.RG, seed ?? field.data)) as [Target, Target]
      const width = Math.round(GRID_ROWS * field.aspect)
      if (width !== this.pushSize.width) {
        this.drop(this.push)
        this.pushSize.width = width
        const rest = new Float32Array(width * GRID_ROWS * 4)
        this.push = [0, 1].map(() => this.target(gl.RGBA16F, width, GRID_ROWS, gl.RGBA, rest)) as [Target, Target]
      }
    }
    if (first || instant) this.stroke = field.stroke
    this.settling = instant ? 0 : SETTLE_SECONDS
    if (instant && !resized) this.settling = 1e-6
  }

  setThumbField(field: Field) {
    if (this.thumb) this.gl.deleteTexture(this.thumb.texture)
    this.thumb = { field, texture: this.texture(this.shapeFormat, field.width, field.height, this.gl.RG, field.data) }
  }

  private bind(unit: number, texture: WebGLTexture, place: WebGLUniformLocation | null) {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(place, unit)
  }

  /** Moves the letters and the jelly on by one frame. */
  step(seconds: number, pointer: { x: number; y: number; vx: number; vy: number; poke: number }) {
    const { gl, field, shapes, push } = this
    if (!field || !shapes || !push || !this.newest) return
    gl.disable(gl.BLEND)
    if (this.settling > 0) {
      this.settling -= seconds
      const mix = this.settling <= 0 ? 1 : 1 - Math.exp(-seconds * 13)
      this.stroke += (field.stroke - this.stroke) * mix
      this.morphing ??= this.build(MORPH)
      this.use(this.morphing)
      gl.bindFramebuffer(gl.FRAMEBUFFER, shapes[1].buffer)
      gl.viewport(0, 0, field.width, field.height)
      this.bind(0, shapes[0].texture, this.morphing.at('uFrom'))
      this.bind(1, this.newest, this.morphing.at('uTo'))
      gl.uniform1f(this.morphing.at('uMix'), mix)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      shapes.reverse()
    }
    // A fixed step keeps the wobble the same on every screen.
    this.spare = Math.min(this.spare + seconds, 0.05)
    this.jelly ??= this.build(JELLY)
    this.use(this.jelly)
    gl.viewport(0, 0, this.pushSize.width, this.pushSize.height)
    gl.uniform2f(this.jelly.at('uGrid'), this.pushSize.width, this.pushSize.height)
    gl.uniform1f(this.jelly.at('uAspect'), field.aspect)
    gl.uniform2f(this.jelly.at('uPointer'), pointer.x, pointer.y)
    gl.uniform2f(this.jelly.at('uVelocity'), pointer.vx, pointer.vy)
    for (let poke = pointer.poke; this.spare >= 1 / 60; this.spare -= 1 / 60, poke = 0) {
      gl.uniform1f(this.jelly.at('uPoke'), poke)
      gl.bindFramebuffer(gl.FRAMEBUFFER, push[1].buffer)
      this.bind(0, push[0].texture, this.jelly.at('uState'))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      push.reverse()
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  private paint(design: Drawn, time: number, field: Field, shape: WebGLTexture, stroke: number, view: View) {
    const { gl } = this
    const built = this.prepare(design.material)
    const { at } = built
    this.use(built)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(view.x ?? 0, view.y ?? 0, view.width, view.height)
    if (view.reveal) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) } else gl.disable(gl.BLEND)
    this.bind(0, shape, at('uField'))
    this.bind(1, view.still || !this.push ? this.flat : this.push[0].texture, at('uPush'))
    this.bind(2, this.glyphs, at('uGlyphs'))
    gl.uniform2f(at('uOrigin'), view.x ?? 0, view.y ?? 0)
    gl.uniform2f(at('uRes'), view.width, view.height)
    gl.uniform1f(at('uAspect'), field.aspect)
    gl.uniform1f(at('uTexel'), 1 / field.height)
    gl.uniform1f(at('uStroke'), Math.max(0.008, stroke))
    gl.uniform2f(at('uBox'), field.layout.top, field.layout.bottom)
    gl.uniform2f(at('uLight'), design.light.x * field.aspect, design.light.y)
    gl.uniform1f(at('uTime'), time)
    gl.uniform1f(at('uMotion'), view.still ? 0 : MOTIONS.indexOf(design.motion))
    gl.uniform1f(at('uPuff'), design.puff / 100)
    gl.uniform1f(at('uA'), design.a / 100)
    gl.uniform1f(at('uB'), design.b / 100)
    gl.uniform1f(at('uFlat'), view.transparent ? 1 : 0)
    gl.uniform4f(at('uReveal'), view.reveal?.x ?? 0, view.reveal?.y ?? 0, view.reveal?.radius ?? 99, view.reveal?.seed ?? 0)
    design.colors.forEach((color, index) => gl.uniform3f(at(`uC${index}`), ...(typeof color === 'string' ? toLinear(color) : color)))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  draw(design: Drawn, time: number, view: View) {
    const shape = this.canRender ? this.shapes?.[0].texture : this.newest
    if (this.field && shape) this.paint(design, time, this.field, shape, this.stroke, view)
  }

  /** Borrows a corner of the main canvas for one sample. Draw the main picture after it, in the same task. */
  drawThumb(design: Drawn, time: number, onto: CanvasRenderingContext2D) {
    if (!this.thumb) return
    const { width, height } = onto.canvas
    if (this.canvas.width < width || this.canvas.height < height) return
    this.paint(design, time, this.thumb.field, this.thumb.texture, this.thumb.field.stroke, { width, height, still: true })
    onto.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height)
  }

  release() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
