import type { Metadata } from 'next'
import Embed from '@/components/studio/embed'

export const metadata: Metadata = { robots: { index: false } }

export default function EmbedPage() {
  return <main><Embed /></main>
}
