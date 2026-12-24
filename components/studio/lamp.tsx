'use client'

import { useRef } from 'react'
import { useDesignStore } from '@/Store/designStore'

const clamp = (value: number) => Math.max(0.02, Math.min(0.98, value))

/** The light in the room. Drag it and every highlight and shadow follows. */
export default function Lamp() {
  const light = useDesignStore(state => state.design.light)
  const change = useDesignStore(state => state.change)
  const offset = useRef({ x: 0, y: 0 })

  return (
    <button
      type="button"
      aria-label={`Lamp, ${Math.round(light.x * 100)}% across, ${Math.round(light.y * 100)}% down. Move it with the arrow keys.`}
      title="Drag the lamp"
      className="lamp absolute z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full active:cursor-grabbing"
      style={{ left: `${light.x * 100}%`, top: `${light.y * 100}%` }}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId)
        const box = event.currentTarget.getBoundingClientRect()
        offset.current = { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }
      }}
      onPointerMove={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
        const room = event.currentTarget.parentElement!.getBoundingClientRect()
        change({ light: { x: clamp((event.clientX - offset.current.x - room.left) / room.width), y: clamp((event.clientY - offset.current.y - room.top) / room.height) } })
      }}
      onKeyDown={event => {
        const step = event.shiftKey ? 0.1 : 0.02
        const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
        if (!move) return
        event.preventDefault()
        change({ light: { x: clamp(light.x + move[0]), y: clamp(light.y + move[1]) } })
      }}
    >
      <span className="lamp-bulb block size-4 rounded-full" />
    </button>
  )
}
