'use client'

import { useRef, useState } from 'react'
import { colorAt, MAX_STOPS, MIN_STOPS, newStop, type Stop } from '@/lib/gradient/gradient'

const clamp = (value: number) => Math.round(Math.max(0, Math.min(100, value)))
const OFF_TRACK = 70

/** The gradient laid out flat, with its colors as beads you can slide, add and pull off. */
export default function StopTrack({ stops, onChange }: { stops: Stop[]; onChange: (stops: Stop[]) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ moved: boolean; x: number } | null>(null)
  const [leaving, setLeaving] = useState<number | null>(null)
  const place = (x: number) => {
    const rect = track.current!.getBoundingClientRect()
    return clamp(((x - rect.left) / rect.width) * 100)
  }
  const set = (id: number, patch: Partial<Stop>) => onChange(stops.map(stop => (stop.id === id ? { ...stop, ...patch } : stop)))
  const remove = (id: number) => { if (stops.length > MIN_STOPS) onChange(stops.filter(stop => stop.id !== id)) }
  const strip = [...stops].sort((a, b) => a.at - b.at).map(stop => `${stop.color} ${stop.at}%`).join(', ')

  return (
    <div
      ref={track}
      role="group"
      aria-label="Gradient colors"
      className={`track relative h-11 rounded-full ${stops.length < MAX_STOPS ? 'cursor-copy' : ''}`}
      style={{ backgroundImage: `linear-gradient(90deg, ${strip})` }}
      onClick={event => {
        if (event.target !== event.currentTarget || stops.length >= MAX_STOPS) return
        const at = place(event.clientX)
        onChange([...stops, newStop(colorAt(stops, at), at)])
      }}
    >
      {stops.map((stop, index) => (
        <label
          key={stop.id}
          className={`bead absolute top-1/2 block size-14 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full active:cursor-grabbing ${leaving === stop.id ? 'opacity-30' : ''}`}
          style={{ left: `${stop.at}%`, backgroundColor: stop.color }}
          title="Drag to move, click for the color, pull away to remove"
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { moved: false, x: event.clientX }
          }}
          onPointerMove={event => {
            const held = drag.current
            if (!held) return
            if (Math.abs(event.clientX - held.x) > 4) held.moved = true
            const rect = track.current!.getBoundingClientRect()
            const away = Math.max(rect.top - event.clientY, event.clientY - rect.bottom)
            if (away > OFF_TRACK) held.moved = true
            setLeaving(away > OFF_TRACK && stops.length > MIN_STOPS ? stop.id : null)
            if (held.moved) set(stop.id, { at: place(event.clientX) })
          }}
          onPointerUp={() => { if (leaving === stop.id) remove(stop.id); setLeaving(null) }}
          onPointerCancel={() => { drag.current = null; setLeaving(null) }}
          onClick={event => {
            // A drag ends in a click too; only a real one should open the picker.
            if (drag.current?.moved) event.preventDefault()
            drag.current = null
          }}
        >
          <input
            type="color"
            value={stop.color}
            aria-label={`Color ${index + 1}, at ${stop.at}%. Arrow keys move it, Delete removes it.`}
            className="absolute inset-0 size-full cursor-[inherit] opacity-0"
            onChange={event => set(stop.id, { color: event.target.value })}
            onKeyDown={event => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
              if (step) { event.preventDefault(); set(stop.id, { at: clamp(stop.at + step * (event.shiftKey ? 10 : 1)) }) }
              if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(stop.id) }
            }}
          />
        </label>
      ))}
    </div>
  )
}
