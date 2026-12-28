import type React from "react"
import type { Metadata, Viewport } from "next"
import { Inter, Sora } from "next/font/google"
import "lenis/dist/lenis.css"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})

const sora = Sora({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sora",
})

export const metadata: Metadata = {
   title: { default: "Owen Siau", template: "%s | Owen Siau" },
   description:
    "Final-year Computer Science student at Bina Nusantara University and Application Developer Intern at PT Nutrifood Indonesia. Available full-time from March 2027.",
    icons: {
      icon: '/maxwell-cat-96.png',                       // general fallback
      shortcut: '/maxwell-cat-96.png',            // Windows/Chrome shortcut
      apple: '/maxwell-cat-180.png',
    
  },
    openGraph: {
      url: "https://onyons.vercel.app/",
      title: "Owen Siau - IT Developer Portfolio",
      description: "Final-year Computer Science student at Bina Nusantara University and Application Developer Intern at PT Nutrifood Indonesia. Available full-time from March 2027.",
      images: [{ url: "https://onyons.vercel.app/goofy-ahh.jpg", 
                width: 1200, height: 800, alt: "Owen Siau" }]
  }
}

// Browser bars, scrollbars and filled-in fields are dark too, from the first moment.
export const viewport: Viewport = { themeColor: "#030309", colorScheme: "dark" }

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable} antialiased dark`}>
      <body>
        {children}
        </body>
    </html>
  )
}
