'use client'

import { useState } from 'react'
import { STARTER, toHash } from '@/lib/type/design'
import { recordVideo, renderPng, renderText, save, SHAPES, VIDEO_SECONDS, type ShapeName } from '@/lib/type/export'
import { useDesignStore } from '@/Store/designStore'
import { live } from './live'

type Job = 'image' | 'video' | 'text' | 'embed'

const row = 'flex h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[15px] font-medium transition-colors hover:bg-black/7 disabled:opacity-50'

/** The export sheet. It lives in the browser's own popover, so Escape and clicking away already work. */
export default function Take() {
  const material = useDesignStore(state => state.design.material)
  const [shape, setShape] = useState<ShapeName>('Screen')
  const [transparent, setTransparent] = useState(false)
  const [busy, setBusy] = useState<Job | null>(null)
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState('')

  const run = async (job: Job, work: () => Promise<string>) => {
    setBusy(job)
    setProgress(0)
    setMessage('')
    try {
      setMessage(await work())
    } catch (error) {
      setMessage(`${error instanceof Error ? error.message : 'Something went wrong'}.`)
    } finally {
      setBusy(null)
    }
  }
  const now = () => useDesignStore.getState().design
  const aspect = () => SHAPES[shape] ?? live.aspect
  const name = () => `${(now().text.trim() || STARTER.text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}-${now().material}`
  const copy = async (text: string, done: string) => {
    try { await navigator.clipboard.writeText(text) } catch { throw new Error('Your browser blocked the clipboard') }
    return done
  }

  return (
    <div id="take" popover="auto" className="take w-[344px] max-w-[calc(100vw-32px)] rounded-2xl bg-[#faf8f3] p-3 text-[#16130f]">
      <fieldset className="mb-2 flex flex-wrap gap-1 border-b border-black/10 pb-3">
        <legend className="px-1 pb-2 text-[13px] opacity-75">Shape</legend>
        {(Object.keys(SHAPES) as ShapeName[]).map(option => (
          <label key={option} className="cursor-pointer rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors hover:bg-black/7 has-checked:bg-[#16130f] has-checked:text-[#faf8f3] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#16130f]">
            <input type="radio" name="shape" checked={shape === option} onChange={() => setShape(option)} className="sr-only" />
            {option}
          </label>
        ))}
      </fieldset>
      <button type="button" disabled={busy !== null} className={row} onClick={() => run('image', async () => { save(await renderPng(now(), live.time, aspect(), transparent), `${name()}.png`); return 'Image saved.' })}>
        {busy === 'image' ? 'Making the image…' : 'Save image'}<span className="text-[13px] font-normal opacity-75">4K PNG</span>
      </button>
      <label className="flex h-9 cursor-pointer items-center gap-2.5 px-3 text-[13px]">
        <input type="checkbox" checked={transparent} onChange={event => setTransparent(event.target.checked)} className="size-4 accent-[#16130f]" />
        Leave out the background
      </label>
      <button type="button" disabled={busy !== null} className={row} onClick={() => run('video', async () => { const { blob, extension } = await recordVideo(now(), live.time, aspect(), setProgress); save(blob, `${name()}.${extension}`); return 'Video saved.' })}>
        {busy === 'video' ? `Recording… ${Math.round(progress * 100)}%` : 'Save video'}<span className="text-[13px] font-normal opacity-75">{VIDEO_SECONDS} seconds</span>
      </button>
      <button type="button" disabled={busy !== null} className={row} onClick={() => run('embed', () => copy(`<iframe src="${window.location.origin}/embed${toHash(now())}" title="${now().text.replace(/[&"<>\n]/g, ' ')}" style="width:100%;aspect-ratio:16/9;border:0" loading="lazy"></iframe>`, 'Embed code copied. It stays alive on your page.'))}>
        Copy embed code<span className="text-[13px] font-normal opacity-75">HTML</span>
      </button>
      {material === 'ascii' && (
        <button type="button" disabled={busy !== null} className={row} onClick={() => run('text', async () => copy(await renderText(now()), 'Copied as plain text. Paste it in any monospace font.'))}>
          Copy characters<span className="text-[13px] font-normal opacity-75">Text</span>
        </button>
      )}
      <p role="status" className="px-3 text-[13px] not-empty:py-2">{message}</p>
    </div>
  )
}
