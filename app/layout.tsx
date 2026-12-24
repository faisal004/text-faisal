import type { Metadata } from 'next'
import './globals.css'
import { interfaceFont } from '@/lib/type/fonts'
import { ThemeProvider } from '@/components/providers/theme-provider'
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
const title = 'Type Lab — words made of chrome, glass, fur and light'
const description = 'Type anything and see it in ten living materials. Push the letters around, move the lamp, then export an image, a video or an embed.'

export const metadata: Metadata = {
  metadataBase: new URL('https://text.uicraft.in'),
  title,
  description,
  openGraph: { title, description, url: '/', siteName: 'Type Lab', type: 'website' },
  twitter: { card: 'summary_large_image', title, description },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={interfaceFont.variable} suppressHydrationWarning data-scroll-behavior="smooth">
      <body className="font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <SpeedInsights />
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  )
}
