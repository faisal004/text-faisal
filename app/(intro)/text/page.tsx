import type { Metadata } from 'next'
import GradientPage from '@/components/gradient/gradient-page'

export const metadata: Metadata = {
  title: 'Gradient text — Type Lab',
  description: 'Slide colors along a bar, see them in your own words, and copy the result as Tailwind classes or CSS.',
}

export default function TextPage() {
  return <GradientPage />
}
