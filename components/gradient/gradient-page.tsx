'use client'

import { Dices } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { FontList, focusRing, Slider } from '@/components/studio/controls'
import Header from '@/components/studio/header'
import { useCopy } from '@/components/studio/use-copy'
import { PRESETS, randomLook, spread, toCss, toImage, toTailwind, type Blend, type Gradient, type Shape } from '@/lib/gradient/gradient'
import { isLight } from '@/lib/type/design'
import { loadFont } from '@/lib/type/field'
import { FONTS, type FontId } from '@/lib/type/fonts'
import StopTrack from './stop-track'

const GROUNDS = ['#f3efe6', '#ffffff', '#16130f', '#1b1440', '#0f2f28']
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** One textarea, set as large as its lines allow. */
function Words({ text, font, image, turning, onChange }: { text: string; font: FontId; image: string; turning: boolean; onChange: (text: string) => void }) {
  const room = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const ruler = useRef<HTMLSpanElement>(null)
  const { family, weight } = FONTS[font]

  useBrowserLayoutEffect(() => {
    let alive = true
    const fit = () => {
      if (!alive) return
      const box = room.current!, measure = ruler.current!
      const size = Math.min((box.clientWidth * 0.96) / measure.offsetWidth, box.clientHeight / measure.offsetHeight) * 100
      area.current!.style.fontSize = `${size}px`
      area.current!.style.height = `${(measure.offsetHeight / 100) * size}px`
    }
    fit()
    loadFont(font, text).then(fit)
    const observer = new ResizeObserver(fit)
    observer.observe(room.current!)
    return () => { alive = false; observer.disconnect() }
  }, [text, font])

  const type: CSSProperties = { fontFamily: family, fontWeight: weight, lineHeight: font === 'pacifico' ? 1.35 : 1.02, paddingBlock: '0.16em' }
  return (
    <div ref={room} className="relative grid h-full w-full items-center overflow-hidden">
      <span ref={ruler} aria-hidden="true" className="invisible absolute top-0 left-0 w-max px-[0.12em] text-[100px] whitespace-pre" style={type}>{`${text || 'Type'}${text.endsWith('\n') ? ' ' : ''}`}</span>
      <textarea
        ref={area}
        value={text}
        onChange={event => onChange(event.target.value)}
        maxLength={80}
        wrap="off"
        spellCheck={false}
        placeholder="Type"
        aria-label="Your text"
        className={`gradient-words block w-full resize-none overflow-hidden bg-clip-text text-center whitespace-pre text-transparent outline-none ${turning ? 'turning' : ''}`}
        style={{ ...type, backgroundImage: image }}
      />
    </div>
  )
}

function Choice<T extends string>({ label, name, options, value, onChange }: { label: string; name: string; options: Record<T, string>; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset className="flex gap-5">
      <legend className="sr-only">{label}</legend>
      {(Object.keys(options) as T[]).map(id => (
        <label key={id} className={`ink-choice flex h-9 cursor-pointer items-center rounded-sm text-[15px] font-medium ${focusRing}`}>
          <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} className="sr-only" />{options[id]}
        </label>
      ))}
    </fieldset>
  )
}

export default function GradientPage() {
  const [text, setText] = useState('Make words\nfeel visible')
  const [font, setFont] = useState<FontId>('cal')
  const [ground, setGround] = useState(GROUNDS[0])
  const [preset, setPreset] = useState<number | null>(0)
  const [gradient, setGradient] = useState<Gradient>(() => ({ stops: spread(PRESETS[0].light), angle: 90, shape: 'linear', blend: 'oklch', turning: false }))
  const tailwind = useCopy()
  const css = useCopy()
  const light = isLight(ground)
  const change = (patch: Partial<Gradient>) => setGradient(current => ({ ...current, ...patch }))
  const colorsOf = (index: number, onLight: boolean) => PRESETS[index][onLight ? 'light' : 'dark']
  const label = (state: string, idle: string) => (state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy blocked' : idle)

  const choose = (index: number) => { setPreset(index); change({ stops: spread(colorsOf(index, light)) }) }
  const stand = (color: string) => {
    setGround(color)
    // A preset has a version for dark pages; colors you picked yourself stay as they are.
    if (preset !== null && isLight(color) !== light) change({ stops: spread(colorsOf(preset, isLight(color))) })
  }
  const shuffle = () => {
    const { index, ...look } = randomLook(preset)
    setPreset(index)
    change({ stops: spread(colorsOf(index, light)), ...look })
  }

  return (
    <main className="studio flex min-h-dvh flex-col transition-colors duration-500 lg:h-dvh" data-ink={light ? 'dark' : 'light'} style={{ '--ground': ground, '--turn': `${gradient.angle}deg`, '--turn-end': `${gradient.angle + 360}deg`, backgroundColor: ground } as CSSProperties}>
      <Header current="/text">
        <div className="flex items-center gap-1 max-sm:order-last max-sm:w-full max-sm:justify-between sm:gap-2">
          <button type="button" aria-label="Shuffle the gradient" title="Shuffle the gradient" onClick={shuffle} className="ink-button grid size-10 place-items-center rounded-full"><Dices className="size-[19px]" /></button>
          <button type="button" onClick={() => css.copy(toCss(gradient))} className="ink-button h-10 rounded-full px-4 text-[15px] font-semibold"><span role="status">{label(css.state, 'Copy CSS')}</span></button>
          <button type="button" onClick={() => tailwind.copy(toTailwind(gradient))} className="ink-solid h-10 rounded-full px-5 text-[15px] font-semibold"><span role="status">{label(tailwind.state, 'Copy Tailwind')}</span></button>
        </div>
      </Header>
      <h1 className="sr-only">Gradient text</h1>

      <div className="h-[36dvh] min-h-52 px-5 lg:h-auto lg:min-h-0 lg:flex-1 lg:px-10">
        <Words text={text} font={font} image={toImage(gradient)} turning={gradient.turning} onChange={setText} />
      </div>

      <div className="mx-auto w-full max-w-3xl px-12 pt-6 pb-4">
        <StopTrack stops={gradient.stops} onChange={stops => { setPreset(null); change({ stops }) }} />
        <p className="pt-5 text-center text-[13px]">Drag a color along the bar. Click the bar to add one, pull one away to remove it.</p>
      </div>

      <section aria-label="Controls" className="grid gap-8 px-5 pt-2 pb-8 lg:grid-cols-[minmax(0,300px)_auto_minmax(0,300px)] lg:items-center lg:justify-between lg:px-8 lg:pb-7">
        <FontList value={font} onChange={setFont} />
        <fieldset className="grid grid-cols-5 gap-3 justify-self-center lg:gap-x-4">
          <legend className="sr-only">Presets</legend>
          {PRESETS.map((item, index) => (
            <label key={item.name} className={`ink-choice flex w-15 cursor-pointer flex-col items-center gap-1.5 rounded-2xl text-[13px] sm:w-18 ${focusRing}`}>
              <input type="radio" name="preset" checked={preset === index} onChange={() => choose(index)} className="sr-only" />
              <span aria-hidden="true" className="swatch block size-15 rounded-2xl sm:size-16" style={{ backgroundImage: `linear-gradient(135deg in oklch, ${colorsOf(index, light).join(', ')})` }} />
              {item.name}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex" role="group" aria-label="Page color">
              {GROUNDS.map((color, index) => (
                <button key={color} type="button" aria-label={`Page color ${index + 1}`} aria-pressed={ground === color} onClick={() => stand(color)} className="colorway grid h-9 w-9 place-items-center">
                  <span className="block size-6 rounded-full" style={{ background: color }} />
                </button>
              ))}
            </div>
            <label className={`flex h-9 cursor-pointer items-center gap-2 text-[15px] ${gradient.shape === 'radial' ? 'opacity-50' : ''}`}>
              <input type="checkbox" checked={gradient.turning} disabled={gradient.shape === 'radial'} onChange={event => change({ turning: event.target.checked })} className="size-4 accent-[var(--ink)]" /> Turning
            </label>
          </div>
          {gradient.shape === 'radial'
            ? <p className="flex h-[46px] items-center text-[13px]">A radial gradient looks the same from every angle.</p>
            : <Slider label="Angle" max={359} unit="°" value={gradient.angle} onChange={angle => change({ angle })} />}
          <div className="flex items-center justify-between gap-4">
            <Choice<Shape> label="Shape" name="shape" options={{ linear: 'Linear', radial: 'Radial', conic: 'Conic' }} value={gradient.shape} onChange={shape => change({ shape, turning: shape === 'radial' ? false : gradient.turning })} />
          </div>
          <Choice<Blend> label="Color blending" name="blend" options={{ oklch: 'Vivid blend', srgb: 'Classic blend' }} value={gradient.blend} onChange={blend => change({ blend })} />
        </div>
      </section>
    </main>
  )
}
