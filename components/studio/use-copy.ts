'use client'

import { useEffect, useRef, useState } from 'react'

export function useCopy() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setState('copied') } catch { setState('failed') }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), 2000)
  }
  return { state, copy }
}
