import type { Metadata } from 'next'
import BannerPage from '@/components/ascii/banner-page'

export const metadata: Metadata = {
  title: 'ASCII banners — Type Lab',
  description: 'Set your words in nine typefaces and ten kinds of character, then paste them into a README, a source file or a terminal.',
}

export default function AsciiPage() {
  return <BannerPage />
}
