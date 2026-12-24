'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { defaultLook, STARTER } from '@/lib/type/design'
import { useDesignStore } from '@/Store/designStore'
import Stage from './stage'

/** The 404, made of balloon. You can still push it around. */
export default function Lost() {
  useEffect(() => {
    useDesignStore.setState({ design: { ...STARTER, ...defaultLook('balloon'), material: 'balloon', text: '404' } })
    return () => useDesignStore.setState({ design: STARTER, past: [], future: [] })
  }, [])
  return (
    <main className="studio fixed inset-0" data-ink="dark">
      <Stage editable={false} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-4 p-8 text-center text-[17px] [&>*]:pointer-events-auto">
        <p>There is no page here. You can still squish the numbers.</p>
        <Link href="/" className="ink-solid flex h-11 items-center rounded-full px-6 text-[15px] font-semibold">Go to the studio</Link>
      </div>
    </main>
  )
}
