'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { defaultLook, MAX_TEXT, STARTER, toLinear, type Design, type RGB } from '@/lib/type/design'
import { Engine, type Drawn } from '@/lib/type/engine'
import { buildField, loadFont } from '@/lib/type/field'
import { FONTS } from '@/lib/type/fonts'
import { caretAt, indexAt, layoutText, type Insets, type Layout } from '@/lib/type/layout'
import { MATERIAL_IDS, MATERIALS } from '@/lib/type/materials'
import { useDesignStore } from '@/Store/designStore'
import { live } from './live'

const REVEAL_SECONDS = 1.1
const CLICK_DISTANCE = 6

type Mover = { x: number; y: number; vx: number; vy: number; poke: number; inside: boolean }
type Drag = { x: number; y: number; moved: boolean }

const mixNumber = (from: number, to: number, amount: number) => from + (to - from) * amount

/** Slides every number of the drawn design towards the chosen one. */
function ease(shown: Drawn, target: Design, amount: number): Drawn {
  return {
    ...target,
    colors: target.colors.map((color, index) => {
      const from = shown.colors[index] as RGB
      return toLinear(color).map((value, channel) => mixNumber(from[channel], value, amount)) as RGB
    }),
    puff: mixNumber(shown.puff, target.puff, amount),
    a: mixNumber(shown.a, target.a, amount),
    b: mixNumber(shown.b, target.b, amount),
    light: { x: mixNumber(shown.light.x, target.light.x, amount), y: mixNumber(shown.light.y, target.light.y, amount) },
  }
}

const settle = (design: Design): Drawn => ({ ...design, colors: design.colors.map(toLinear) })

type StageProps = {
  /** The controls at the bottom, which the words keep clear of. */
  consoleRef?: RefObject<HTMLElement | null>
  editable?: boolean
  onTouched?: () => void
}

export default function Stage({ consoleRef, editable = true, onTouched }: StageProps) {
  const area = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const mover = useRef<Mover>({ x: -9, y: -9, vx: 0, vy: 0, poke: 0, inside: false })
  const drag = useRef<Drag | null>(null)
  const [layout, setLayout] = useState<Layout | null>(null)
  const [focused, setFocused] = useState(false)
  const [selection, setSelection] = useState({ start: STARTER.text.length, end: STARTER.text.length })
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const design = useDesignStore(state => state.design)
  const change = useDesignStore(state => state.change)

  useEffect(() => {
    const element = area.current!, surface = canvas.current!
    let engine: Engine
    try {
      engine = new Engine(surface)
    } catch {
      queueMicrotask(() => setFailed(true))
      return
    }
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let alive = true, frame = 0, last = performance.now(), born = 0, quality = 1, slow = 0
    let size = { width: 1, height: 1 }
    let target = useDesignStore.getState().design
    let shown = settle(target)
    let leaving: { design: Drawn; began: number; x: number; y: number } | null = null
    let request = 0, building = false, wanted = false, thumbKey = ''
    let queued: number | undefined

    const insets = (): Insets => {
      const { height, width } = size
      const side = Math.max(0.05 * width, 20) / height
      const box = consoleRef?.current
      const keyboard = window.visualViewport ? window.innerHeight - window.visualViewport.height : 0
      if (keyboard > 120 && document.activeElement === input.current) return { top: 76 / height, bottom: (keyboard + 24) / height, left: side, right: side }
      if (!box || useDesignStore.getState().bare) return { top: 0.09, bottom: 0.09, left: side, right: side }
      return { top: 84 / height, bottom: Math.min(0.6, (box.offsetHeight + 34) / height), left: side, right: side }
    }

    // Only one shape is worked out at a time; whatever was typed meanwhile is picked up when it lands.
    const rebuild = async () => {
      if (building) { wanted = true; return }
      building = true
      wanted = false
      const mine = ++request, aspect = size.width / size.height, space = insets()
      await loadFont(target.font, target.text)
      if (alive) setLayout(layoutText(target.text, target.font, aspect, space))
      const field = await buildField(target, aspect, space)
      building = false
      if (!alive || mine !== request) return
      engine.setField(field, calm.matches)
      if (!born) { born = performance.now(); element.dataset.ready = 'true' }
      if (wanted) rebuild()
      else rebuildThumbs()
    }

    const rebuildThumbs = async () => {
      if (!live.thumbs.size) return
      const letter = [...target.text.trim()][0] ?? 'a', key = `${letter}${target.font}`
      if (key === thumbKey) return
      thumbKey = key
      const field = await buildField({ text: letter, font: target.font, weight: 50 }, 1, { top: 0.17, right: 0.17, bottom: 0.17, left: 0.17 }, 192)
      if (!alive || key !== thumbKey) return
      engine.setThumbField(field)
      MATERIAL_IDS.forEach(material => live.staleThumbs.add(material))
    }

    const resize = () => {
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      size = { width: rect.width, height: rect.height }
      live.aspect = rect.width / rect.height
      element.style.setProperty('--stage-height', `${rect.height}px`)
      const ratio = Math.min(window.devicePixelRatio || 1, 2) * quality
      const width = Math.round(rect.width * ratio), height = Math.round(rect.height * ratio)
      if (surface.width !== width || surface.height !== height) { surface.width = width; surface.height = height }
    }
    const reshape = () => { resize(); window.clearTimeout(queued); queued = window.setTimeout(rebuild, born ? 90 : 0) }

    const drawThumbs = (time: number) => {
      const next = live.hovered ?? [...live.staleThumbs].find(material => engine.isReady(material))
      if (!next) {
        const waiting = [...live.staleThumbs][0]
        if (waiting) engine.prepare(waiting)
        return
      }
      const onto = live.thumbs.get(next)
      live.staleThumbs.delete(next)
      if (!onto) return
      const { looks, design: now } = useDesignStore.getState()
      const look = next === now.material ? now : looks[next] ?? defaultLook(next)
      engine.drawThumb({ ...now, ...look, material: next, colors: look.colors, a: next === 'ascii' ? 100 : look.a, light: { x: 0.22, y: 0.02 } }, time, onto)
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const seconds = Math.min((now - last) / 1000, 0.1)
      last = now
      if (!engine.current) return
      if (!calm.matches) live.time += seconds
      const pointer = mover.current
      engine.step(seconds, calm.matches ? { ...pointer, vx: 0, vy: 0, poke: 0 } : pointer)
      pointer.poke = 0
      pointer.vx *= 0.6
      pointer.vy *= 0.6
      shown = ease(shown, target, 1 - Math.exp(-seconds * 11))

      // Compiling a sample is work, so it waits until the first words have finished arriving.
      if (now - born > 1300) drawThumbs(live.time)
      const view = { width: surface.width, height: surface.height }
      const progress = leaving ? (now - leaving.began) / 1000 / REVEAL_SECONDS : 1
      if (leaving && progress < 1) {
        const reach = size.width / size.height + 1.1
        engine.draw(leaving.design, live.time, view)
        engine.draw(shown, live.time, { ...view, reveal: { x: leaving.x, y: leaving.y, radius: reach * progress * progress * (1.7 - 0.7 * progress), seed: leaving.began % 97 } })
      } else {
        leaving = null
        engine.draw(shown, live.time, view)
      }

      // If this device can't keep up, give up sharpness before smoothness.
      // A tenth of a second means the browser is resting a covered window, not struggling.
      if (now - born > 4000 && seconds < 0.099) {
        slow = seconds > 0.026 ? slow + 1 : Math.max(0, slow - 2)
        if (slow > 45 && quality > 0.5) { quality *= 0.8; slow = 0; resize() }
      }
    }

    const unsubscribe = useDesignStore.subscribe((state, before) => {
      const next = state.design
      if (state.bare !== before.bare) window.setTimeout(rebuild, 0)
      if (next === target) return
      if (next.material !== target.material) {
        const rect = element.getBoundingClientRect(), from = live.origin
        if (!calm.matches) {
          leaving = {
            design: shown,
            began: performance.now(),
            x: from ? (from.x - rect.left) / rect.height : live.aspect / 2,
            y: from ? (from.y - rect.top) / rect.height : 0.5,
          }
        }
        shown = settle(next)
      }
      live.origin = null
      const reshaped = next.text !== target.text || next.font !== target.font || next.weight !== target.weight
      target = next
      live.staleThumbs.add(next.material)
      if (reshaped) rebuild()
    })

    const lost = (event: Event) => { event.preventDefault(); if (alive) setAttempt(count => count + 1) }
    surface.addEventListener('webglcontextlost', lost)
    const observer = new ResizeObserver(reshape)
    observer.observe(element)
    if (consoleRef?.current) observer.observe(consoleRef.current)
    window.visualViewport?.addEventListener('resize', reshape)
    resize()
    rebuild()
    frame = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      window.clearTimeout(queued)
      unsubscribe()
      observer.disconnect()
      window.visualViewport?.removeEventListener('resize', reshape)
      surface.removeEventListener('webglcontextlost', lost)
      engine.release()
    }
  }, [attempt, consoleRef])

  // Typing works from anywhere on the page, without clicking on the words first.
  useEffect(() => {
    if (!editable) return
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      const { undo, redo } = useDesignStore.getState()
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a' && !(event.target as HTMLElement).closest('[popover]')) {
        event.preventDefault()
        input.current?.focus({ preventScroll: true })
        input.current?.select()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1 || event.key === ' ') return
      if ((event.target as HTMLElement).closest('textarea, input:not([type=range]):not([type=radio]):not([type=checkbox]), [popover]')) return
      input.current?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editable])

  const place = useCallback((event: PointerEvent) => {
    const rect = area.current!.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.height, y: (event.clientY - rect.top) / rect.height }
  }, [])

  const onPointerMove = (event: PointerEvent) => {
    const point = place(event), pointer = mover.current
    if (event.pointerType !== 'mouse' && !drag.current) return
    if (pointer.inside) {
      const limit = (value: number) => Math.max(-2.4, Math.min(2.4, value))
      pointer.vx = limit(pointer.vx + (point.x - pointer.x) * 22)
      pointer.vy = limit(pointer.vy + (point.y - pointer.y) * 22)
    }
    Object.assign(pointer, point, { inside: true })
    const held = drag.current
    if (held && Math.hypot(event.clientX - held.x, event.clientY - held.y) > CLICK_DISTANCE) { held.moved = true; onTouched?.() }
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    drag.current = { x: event.clientX, y: event.clientY, moved: false }
    Object.assign(mover.current, place(event), { vx: 0, vy: 0, inside: true })
  }

  const onPointerUp = (event: PointerEvent) => {
    const held = drag.current
    drag.current = null
    if (event.pointerType !== 'mouse') mover.current.inside = false
    if (!held || held.moved) return
    const point = place(event)
    mover.current.poke = 1
    onTouched?.()
    if (!editable || !layout || !input.current) return
    const index = indexAt(layout, point.x, point.y)
    input.current.focus({ preventScroll: true })
    input.current.setSelectionRange(index, index)
  }

  const caret = layout && caretAt(layout, selection.end)
  const picked = layout && selection.start !== selection.end
    ? layout.lines.flatMap(line => {
        const from = Math.max(selection.start, line.start), to = Math.min(selection.end, line.start + line.text.length)
        return from < to ? [{ key: line.start, left: line.stops[from - line.start], right: line.stops[to - line.start], baseline: line.baseline }] : []
      })
    : []
  const unit = (value: number) => `calc(${value} * var(--stage-height))`

  return (
    <div
      ref={area}
      className={`stage absolute inset-0 touch-none overflow-hidden select-none ${editable ? 'cursor-text' : ''}`}
      style={{ backgroundColor: design.colors[0] }}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null; mover.current.inside = false }}
      onPointerLeave={() => { drag.current = null; mover.current.inside = false }}
    >
      {!failed && <canvas key={attempt} ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />}
      {failed && (
        <p className="absolute inset-0 grid place-items-center p-8 pb-72 text-center break-words whitespace-pre-wrap" style={{ color: design.colors[1], fontFamily: FONTS[design.font].family, fontSize: 'clamp(3rem, 14vw, 11rem)', lineHeight: 0.95 }}>{design.text}</p>
      )}
      <h1 className="sr-only">Type Lab: {design.text} in {MATERIALS[design.material].name}</h1>
      {editable && (
        <>
          {picked.map(range => <span key={range.key} aria-hidden="true" className="pointer-events-none absolute rounded-md bg-[var(--ink)] opacity-20" style={{ left: unit(range.left), width: unit(range.right - range.left), top: unit(range.baseline - layout!.size * 0.82), height: unit(layout!.size) }} />)}
          {focused && caret && selection.start === selection.end && (
            <span key={`${selection.end}${design.text.length}`} aria-hidden="true" className="caret pointer-events-none absolute rounded-full bg-[var(--ink)]" style={{ left: unit(caret.x), top: unit(caret.line.baseline - layout!.size * 0.76), height: unit(layout!.size * 0.86), width: 'max(3px, 0.35vmin)' }} />
          )}
          <textarea
            ref={input}
            value={design.text}
            maxLength={MAX_TEXT}
            aria-label="Your text"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            className="pointer-events-none absolute top-1/3 left-1/2 h-10 w-40 -translate-x-1/2 resize-none text-base opacity-0"
            onChange={event => {
              onTouched?.()
              change({ text: event.target.value })
              setSelection({ start: event.target.selectionStart, end: event.target.selectionEnd })
            }}
            onSelect={event => setSelection({ start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd })}
            onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.blur() }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
        </>
      )}
    </div>
  )
}
