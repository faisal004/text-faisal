import type { Metadata } from 'next'
import Lost from '@/components/studio/lost'

export const metadata: Metadata = { title: 'Page not found — Type Lab' }

export default function NotFoundPage() {
  return <Lost />
}
