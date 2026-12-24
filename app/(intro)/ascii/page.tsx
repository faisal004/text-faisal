import type { Metadata } from 'next'
import Navbar from '../_components/navbar'
import AsciiSection from './_components/ascii-section'

export const metadata: Metadata = {
  title: 'ASCII banners — Type Lab',
  description: 'Turn a few words into block lettering for READMEs, source files and launch notes.',
}

export default function AsciiPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <AsciiSection />
    </div>
  )
}
