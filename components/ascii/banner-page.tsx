'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { FontList, focusRing, Slider } from '@/components/studio/controls'
import Header from '@/components/studio/header'
import { useCopy } from '@/components/studio/use-copy'
import { FILL_IDS, FILLS, FORMATS, MAX_BANNER, renderBanner, wrapBanner, type Face, type Fill, type Format } from '@/lib/ascii/banner'
import { isLight } from '@/lib/type/design'
import { loadFont } from '@/lib/type/field'

const GROUNDS = ['#d4ff1f', '#16130f', '#f3efe6', '#ff6f3c', '#2430e8']
const SPARKS = [...'/\\|-+*=<>%&$?!:;~^']

/** The banner as text you can select. Characters near the cursor scatter, then fall back into place. */
function Banner({ lines }: { lines: string[] }) {
  const box = useRef<HTMLDivElement>(null)
  const pre = useRef<HTMLPreElement>(null)
  const columns = Math.max(...lines.map(line => [...line].length), 1)

  useEffect(() => {
    const room = box.current!, text = pre.current!
    const plain = lines.join('\n')
    text.textContent = plain
    const fit = () => {
      text.style.fontSize = '20px'
      const { width, height } = text.getBoundingClientRect()
      const size = Math.min(34, 20 * Math.min(room.clientWidth / width, room.clientHeight / height))
      text.style.fontSize = `${size}px`
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(room)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => observer.disconnect()

    const grid = lines.map(line => [...line.padEnd(columns)])
    const heat = new Float32Array(columns * lines.length)
    let frame = 0, last = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < 34) return
      last = now
      let warm = false
      const output = grid.map((line, row) => line.map((character, column) => {
        const at = row * columns + column
        if (heat[at] < 0.06) return character
        heat[at] *= 0.9
        warm = true
        if (character === ' ') return heat[at] > 0.72 && Math.random() < 0.25 ? '·' : ' '
        return Math.random() < heat[at] ? SPARKS[(Math.random() * SPARKS.length) | 0] : character
      }).join('').trimEnd()).join('\n')
      text.textContent = warm ? output : plain
      if (!warm) { cancelAnimationFrame(frame); frame = 0 }
    }
    const onMove = (event: PointerEvent) => {
      // Leave the characters alone while they are being selected.
      if (event.buttons || window.getSelection()?.toString()) return
      const rect = text.getBoundingClientRect()
      const cellWidth = rect.width / columns, cellHeight = rect.height / lines.length
      const x = event.clientX - rect.left, y = event.clientY - rect.top, reach = Math.max(34, rect.width * 0.06)
      for (let row = 0; row < lines.length; row++) {
        for (let column = 0; column < columns; column++) {
          const far = Math.hypot((column + 0.5) * cellWidth - x, (row + 0.5) * cellHeight - y) / reach
          if (far < 1) heat[row * columns + column] = Math.max(heat[row * columns + column], 1 - far * far)
        }
      }
      if (!frame) frame = requestAnimationFrame(tick)
    }
    room.addEventListener('pointermove', onMove)
    return () => { observer.disconnect(); room.removeEventListener('pointermove', onMove); cancelAnimationFrame(frame) }
  }, [lines, columns])

  return (
    <div ref={box} className="grid h-full w-full min-w-0 place-items-center overflow-hidden">
      <pre ref={pre} aria-label="ASCII banner" className="banner w-max" />
    </div>
  )
}

export default function BannerPage() {
  const [text, setText] = useState('hello')
  const [face, setFace] = useState<Face>('classic')
  const [fill, setFill] = useState<Fill>('block')
  const [shadow, setShadow] = useState(true)
  const [columns, setColumns] = useState(90)
  const [format, setFormat] = useState<Format>('readme')
  const [ground, setGround] = useState(GROUNDS[0])
  const [ready, setReady] = useState<Face | null>(null)
  const { state, copy } = useCopy()

  useEffect(() => {
    let alive = true
    const done = () => { if (alive) setReady(face) }
    if (face === 'classic') queueMicrotask(done)
    else loadFont(face, text).then(done)
    return () => { alive = false }
  }, [face, text])

  const drawn = ready ?? 'classic'
  const lines = useMemo(() => (ready ? renderBanner({ text, face: drawn, fill, shadow, columns }) : ['']), [ready, drawn, text, fill, shadow, columns])
  const widest = Math.max(...lines.map(line => [...line].length))

  return (
    <main className="studio flex min-h-dvh flex-col transition-colors duration-500 lg:h-dvh" data-ink={isLight(ground) ? 'dark' : 'light'} style={{ '--ground': ground, backgroundColor: ground } as CSSProperties}>
      <Header current="/ascii">
        <button type="button" onClick={() => copy(wrapBanner(lines, format))} className="ink-solid h-10 min-w-32 rounded-full px-5 text-[15px] font-semibold">
          <span role="status">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy blocked' : 'Copy banner'}</span>
        </button>
      </Header>
      <h1 className="sr-only">ASCII banners</h1>

      <div className="h-[34dvh] min-h-52 px-5 lg:h-auto lg:min-h-0 lg:flex-1 lg:px-12"><Banner lines={lines} /></div>

      <div className="flex flex-col items-center gap-1 px-5 py-6">
        <input
          value={text}
          onChange={event => setText(event.target.value)}
          maxLength={MAX_BANNER}
          aria-label="Banner text"
          spellCheck={false}
          autoComplete="off"
          placeholder="Type something"
          className="w-full max-w-md border-b-2 border-[var(--ink)] bg-transparent py-1.5 text-center text-xl font-semibold outline-none placeholder:text-current placeholder:opacity-60"
        />
        <p className="pt-1 text-[13px] tabular-nums">{widest} characters wide, {lines.length} lines tall</p>
      </div>

      <section aria-label="Controls" className="grid gap-8 px-5 pb-8 lg:grid-cols-[minmax(0,300px)_auto_minmax(0,300px)] lg:items-center lg:justify-between lg:px-8 lg:pb-7">
        <div>
          <FontList value={face === 'classic' ? null : face} onChange={setFace}>
            <label className={`ink-choice col-span-2 flex h-11 cursor-pointer items-center rounded-sm font-mono text-[17px] font-bold ${focusRing}`}>
              <input type="radio" name="font" checked={face === 'classic'} onChange={() => setFace('classic')} className="sr-only" />
              Classic pixels
            </label>
          </FontList>
        </div>
        <fieldset className="grid grid-cols-5 gap-x-3 gap-y-3 justify-self-center lg:gap-x-4">
          <legend className="sr-only">Characters</legend>
          {FILL_IDS.map(id => (
            <label key={id} className={`ink-choice flex w-15 cursor-pointer flex-col items-center gap-1.5 rounded-2xl text-center text-[13px] sm:w-18 ${focusRing}`}>
              <input type="radio" name="fill" checked={fill === id} onChange={() => setFill(id)} className="sr-only" />
              <span aria-hidden="true" className="tile grid size-15 place-items-center rounded-2xl font-mono text-[19px] leading-none font-bold whitespace-pre sm:size-16">{FILLS[id].sample}</span>
              {FILLS[id].name}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex" role="group" aria-label="Page color">
              {GROUNDS.map((color, index) => (
                <button key={color} type="button" aria-label={`Page color ${index + 1}`} aria-pressed={ground === color} onClick={() => setGround(color)} className="colorway grid h-9 w-9 place-items-center">
                  <span className="block size-6 rounded-full" style={{ background: color }} />
                </button>
              ))}
            </div>
            <label className="flex h-9 cursor-pointer items-center gap-2 text-[15px]">
              <input type="checkbox" checked={shadow} onChange={event => setShadow(event.target.checked)} className="size-4 accent-[var(--ink)]" /> Shadow
            </label>
          </div>
          {face === 'classic'
            ? <p className="flex h-[46px] items-center text-[13px]">Pick a typeface to change the width.</p>
            : <Slider label="Width" min={40} max={160} value={columns} onChange={setColumns} />}
          <fieldset className="flex justify-between">
            <legend className="pb-1 text-[13px]">Copy as</legend>
            {(Object.keys(FORMATS) as Format[]).map(id => (
              <label key={id} className={`ink-choice flex h-9 cursor-pointer items-center rounded-sm text-[15px] font-medium ${focusRing}`}>
                <input type="radio" name="format" checked={format === id} onChange={() => setFormat(id)} className="sr-only" />
                {FORMATS[id]}
              </label>
            ))}
          </fieldset>
        </div>
      </section>
    </main>
  )
}
