'use client'

import { Check, Dices, Eye, EyeOff, Link2, Redo2, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from 'react'
import { fromHash, isLight, shuffle, toHash } from '@/lib/type/design'
import { MATERIALS } from '@/lib/type/materials'
import { useDesignStore } from '@/Store/designStore'
import { Fonts, Materials, Tune } from './controls'
import Lamp from './lamp'
import Stage from './stage'
import Take from './take'

const TABS = ['Material', 'Typeface', 'Tune'] as const

function Tool({ label, className = '', ...props }: { label: string } & ComponentProps<'button'>) {
  return <button type="button" aria-label={label} title={label} className={`ink-button grid size-10 place-items-center rounded-full [&_svg]:size-[19px] ${className}`} {...props} />
}

export function useSharedDesign() {
  useEffect(() => {
    const load = () => {
      const shared = fromHash(window.location.hash)
      if (shared) useDesignStore.getState().change(shared)
      return Boolean(shared)
    }
    load()
    window.addEventListener('hashchange', load)
    return () => window.removeEventListener('hashchange', load)
  }, [])
}

export default function Studio() {
  const ground = useDesignStore(state => state.design.colors[0])
  const lit = useDesignStore(state => MATERIALS[state.design.material].lit)
  const bare = useDesignStore(state => state.bare)
  const canUndo = useDesignStore(state => state.past.length > 0)
  const canRedo = useDesignStore(state => state.future.length > 0)
  const { undo, redo, change } = useDesignStore.getState()
  const deck = useRef<HTMLElement>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>('Material')
  const [touched, setTouched] = useState(false)
  const [link, setLink] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [rolls, setRolls] = useState(0)
  useSharedDesign()

  const share = async () => {
    const hash = toHash(useDesignStore.getState().design)
    // In the address bar too, so it can be copied by hand if the clipboard is blocked.
    window.history.replaceState(null, '', hash)
    try { await navigator.clipboard.writeText(window.location.href); setLink('copied') } catch { setLink('failed') }
    window.setTimeout(() => setLink('idle'), 2400)
  }

  return (
    <div className="studio fixed inset-0 overflow-hidden" data-ink={isLight(ground) ? 'dark' : 'light'} style={{ '--ground': ground } as CSSProperties}>
      <Stage consoleRef={deck} onTouched={() => setTouched(true)} />
      {lit && !bare && <Lamp />}

      <header inert={bare} className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-4 transition-opacity duration-300 md:px-6 md:py-5 [&>*]:pointer-events-auto ${bare ? 'opacity-0' : ''}`}>
        <nav aria-label="Pages" className="flex h-10 items-center gap-5 text-[15px] font-medium">
          <span className="font-cal text-[22px] tracking-tight">Type Lab</span>
          <span className="hidden items-center gap-5 md:flex">
            <Link href="/ascii" className="ink-link">ASCII banners</Link>
            <Link href="/text" className="ink-link">Gradient text</Link>
            <a href="https://github.com/faisal004/text-faisal" target="_blank" rel="noreferrer" className="ink-link">Source</a>
          </span>
        </nav>
        <div className="flex items-center gap-0.5" role="toolbar" aria-label="Actions">
          <Tool label="Undo" onClick={undo} disabled={!canUndo}><Undo2 /></Tool>
          <Tool label="Redo" onClick={redo} disabled={!canRedo} className="max-sm:hidden"><Redo2 /></Tool>
          <Tool label="Shuffle everything but the words" onClick={() => { setRolls(count => count + 1); change(shuffle(useDesignStore.getState().design)) }}>
            <Dices className="transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ transform: `rotate(${rolls * 180}deg)` }} />
          </Tool>
          <Tool label="Hide the controls" onClick={() => useDesignStore.setState({ bare: true })} className="max-sm:hidden"><EyeOff /></Tool>
          <Tool label="Copy a link to this" onClick={share}>{link === 'copied' ? <Check /> : <Link2 />}</Tool>
          <button type="button" popoverTarget="take" className="ink-solid ml-2 h-10 rounded-full px-5 text-[15px] font-semibold">Export</button>
        </div>
      </header>
      <Take />

      <p role="status" className={`ink-note absolute top-20 right-4 z-20 md:right-6 ${link === 'idle' ? 'opacity-0' : ''}`}>
        {link === 'copied' ? 'Link copied' : link === 'failed' ? 'Copy the link from the address bar' : ''}
      </p>

      <section ref={deck} inert={bare} aria-label="Controls" className={`deck absolute inset-x-0 bottom-0 z-10 pb-[max(1rem,env(safe-area-inset-bottom))] transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] lg:px-8 lg:pb-7 ${bare ? 'translate-y-10 opacity-0' : ''}`}>
        <p aria-hidden={touched} className={`pb-5 text-center text-[15px] transition-opacity duration-500 ${touched ? 'opacity-0' : ''}`}>Just type. Then push the letters around.</p>
        <div role="group" aria-label="Control sets" className="flex justify-center gap-6 pb-2 lg:hidden">
          {TABS.map(name => <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)} className="ink-choice h-10 text-[15px] font-medium">{name}</button>)}
        </div>
        <div className="grid h-[212px] items-start lg:h-auto lg:grid-cols-[minmax(0,300px)_auto_minmax(0,300px)] lg:items-center lg:justify-between lg:gap-8">
          <div className={`px-5 lg:block lg:px-0 ${tab === 'Typeface' ? '' : 'hidden'}`}><Fonts /></div>
          <div className={`min-w-0 max-lg:self-center lg:block ${tab === 'Material' ? '' : 'hidden'}`}><Materials /></div>
          <div className={`px-5 lg:block lg:px-0 ${tab === 'Tune' ? '' : 'hidden'}`}><Tune /></div>
        </div>
      </section>

      {bare && (
        <button type="button" onClick={() => useDesignStore.setState({ bare: false })} className="ink-button absolute right-4 bottom-4 z-20 flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100">
          <Eye className="size-4" /> Show controls
        </button>
      )}
    </div>
  )
}
