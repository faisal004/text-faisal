import type { Metadata } from 'next'
import Navbar from '../_components/navbar'
import TextsSection from './_components/text-section'

export const metadata: Metadata = {
  title: 'Gradient text — Type Lab',
  description: 'Set a three-color text gradient and copy it as Tailwind classes.',
}

export default function TextPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <TextsSection />
    </div>
  )
}
