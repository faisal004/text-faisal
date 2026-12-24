'use client'

import type { ReactNode } from 'react'
import { MOTIONS } from '@/lib/type/design'
import { FONT_IDS, FONTS, type FontId } from '@/lib/type/fonts'
import { MATERIAL_IDS, MATERIALS, type Colors, type MaterialId } from '@/lib/type/materials'
import { useDesignStore } from '@/Store/designStore'
import { live } from './live'

export const focusRing = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--ink)]'

export function Fonts() {
  const font = useDesignStore(state => state.design.font)
  const change = useDesignStore(state => state.change)
  return <FontList value={font} onChange={id => change({ font: id })} />
}

export function FontList({ value, onChange, children }: { value: FontId | null; onChange: (font: FontId) => void; children?: ReactNode }) {
  return (
    <fieldset className="grid grid-cols-2 gap-x-5">
      <legend className="sr-only">Typeface</legend>
      {children}
      {FONT_IDS.map(id => (
        <label key={id} className={`ink-choice flex h-11 cursor-pointer items-center rounded-sm text-[21px] leading-none whitespace-nowrap ${focusRing}`} style={{ fontFamily: FONTS[id].family, fontWeight: FONTS[id].weight }}>
          <input type="radio" name="font" value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
          {FONTS[id].name}
        </label>
      ))}
    </fieldset>
  )
}

function Swatch({ id }: { id: MaterialId }) {
  const active = useDesignStore(state => state.design.material === id)
  const use = useDesignStore(state => state.useMaterial)
  return (
    <label
      className={`ink-choice group flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1.5 rounded-2xl text-[13px] ${focusRing}`}
      onPointerEnter={event => { if (event.pointerType === 'mouse') live.hovered = id }}
      onPointerLeave={() => { live.hovered = null; live.staleThumbs.add(id) }}
    >
      <input
        type="radio"
        name="material"
        value={id}
        checked={active}
        className="sr-only"
        onChange={event => {
          const box = event.currentTarget.parentElement!.getBoundingClientRect()
          live.origin = { x: box.left + box.width / 2, y: box.top + 32 }
          use(id)
        }}
      />
      <canvas
        width={128}
        height={128}
        aria-hidden="true"
        className="swatch size-16 rounded-2xl"
        style={{ backgroundColor: MATERIALS[id].colors[0] }}
        ref={element => {
          const context = element?.getContext('2d')
          if (context) { live.thumbs.set(id, context); live.staleThumbs.add(id) }
          return () => { live.thumbs.delete(id) }
        }}
      />
      {MATERIALS[id].name}
    </label>
  )
}

export function Materials() {
  return (
    <fieldset className="swatches quiet-scroll flex gap-3 overflow-x-auto px-5 py-1 lg:grid lg:grid-cols-5 lg:gap-x-4 lg:gap-y-2.5 lg:overflow-visible lg:p-0">
      <legend className="sr-only">Material</legend>
      {MATERIAL_IDS.map(id => <Swatch key={id} id={id} />)}
    </fieldset>
  )
}

type SliderProps = { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; unit?: string }

export function Slider({ label, value, onChange, min = 0, max = 100, unit = '' }: SliderProps) {
  return (
    <label className="block text-[13px]">
      <span className="flex justify-between"><span>{label}</span><output className="tabular-nums opacity-75">{Math.round(value)}{unit}</output></span>
      <input type="range" min={min} max={max} value={value} onChange={event => onChange(Number(event.target.value))} className="ink-range w-full" style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
    </label>
  )
}

function Colorways() {
  const { material, colors } = useDesignStore(state => state.design)
  const change = useDesignStore(state => state.change)
  const { colorways, colorNames } = MATERIALS[material]
  const same = (other: Colors) => other.every((color, index) => color === colors[index])
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex" role="group" aria-label="Colorways">
        {colorways.map((way, index) => (
          <button key={way.join()} type="button" aria-label={`Colorway ${index + 1}`} aria-pressed={same(way)} onClick={() => change({ colors: way })} className="colorway grid h-9 w-8 place-items-center">
            <span className="block size-6 rounded-full" style={{ background: `linear-gradient(90deg, ${way[0]} 50%, ${way[1]} 50%)` }} />
          </button>
        ))}
      </div>
      <div className="flex gap-1.5" role="group" aria-label="Your own colors">
        {colors.map((color, index) => (
          <input
            key={index}
            type="color"
            value={color}
            aria-label={colorNames[index]}
            title={colorNames[index]}
            onChange={event => change({ colors: colors.map((old, at) => (at === index ? event.target.value : old)) as Colors })}
            className="ink-well"
          />
        ))}
      </div>
    </div>
  )
}

export function Tune() {
  const { material, weight, puff, a, b, motion } = useDesignStore(state => state.design)
  const change = useDesignStore(state => state.change)
  const { aName, bName } = MATERIALS[material]
  const depth: ReactNode = material === 'neon' ? null : <Slider label="Puff" value={puff} onChange={value => change({ puff: value })} />
  return (
    <div className="flex flex-col gap-2.5">
      <Colorways />
      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
        <Slider label={aName} value={a} onChange={value => change({ a: value })} />
        <Slider label={bName} value={b} onChange={value => change({ b: value })} />
        <Slider label="Weight" value={weight} onChange={value => change({ weight: value })} />
        {depth}
      </div>
      <fieldset className="flex justify-between">
        <legend className="sr-only">Movement</legend>
        {MOTIONS.map(name => (
          <label key={name} className={`ink-choice flex h-9 cursor-pointer items-center rounded-sm text-[15px] font-medium capitalize ${focusRing}`}>
            <input type="radio" name="motion" value={name} checked={motion === name} onChange={() => change({ motion: name })} className="sr-only" />
            {name}
          </label>
        ))}
      </fieldset>
    </div>
  )
}
