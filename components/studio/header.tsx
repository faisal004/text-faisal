import Link from 'next/link'
import type { ReactNode } from 'react'

const PAGES = [
  { href: '/', label: 'Studio' },
  { href: '/ascii', label: 'ASCII banners' },
  { href: '/text', label: 'Gradient text' },
] as const

type HeaderProps = { current?: (typeof PAGES)[number]['href']; hidden?: boolean; className?: string; children?: ReactNode }

export default function Header({ current, hidden = false, className = '', children }: HeaderProps) {
  return (
    <header inert={hidden} className={`pointer-events-none z-20 flex flex-wrap items-start justify-between gap-x-4 p-4 transition-opacity duration-300 md:px-6 md:py-5 [&>*]:pointer-events-auto ${hidden ? 'opacity-0' : ''} ${className}`}>
      <nav aria-label="Pages" className="contents text-[15px] font-medium md:flex md:h-10 md:items-center md:gap-5">
        <Link href="/" className="flex h-10 items-center font-cal text-[22px] tracking-tight">Type Lab</Link>
        <span className="order-last flex h-9 w-full items-center gap-5 md:order-none md:h-10 md:w-auto">
          {PAGES.map(page => <Link key={page.href} href={page.href} aria-current={page.href === current ? 'page' : undefined} className="ink-link whitespace-nowrap">{page.label}</Link>)}
          <a href="https://github.com/faisal004/text-faisal" target="_blank" rel="noreferrer" className="ink-link max-lg:hidden">Source</a>
          <a href="https://www.faisalhusa.in/" target="_blank" rel="noreferrer" className="ink-link max-lg:hidden">Faisal Husain</a>
        </span>
      </nav>
      {children}
    </header>
  )
}
