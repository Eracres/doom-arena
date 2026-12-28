import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/navbar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://doom-arena.vercel.app";
const DESCRIPTION =
  "Reserva puestos PC gaming, consolas, realidad virtual y simuladores en Doom Arena. Disponibilidad en tiempo real, sin esperas.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Doom Arena | Sala gaming y VR",
    template: "%s | Doom Arena",
  },
  description: DESCRIPTION,
  keywords: [
    "sala gaming",
    "realidad virtual",
    "VR",
    "simuladores",
    "reservas",
    "PC gaming",
    "consolas",
  ],
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: SITE_URL,
    siteName: "Doom Arena",
    title: "Doom Arena | Sala gaming y VR",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: "Doom Arena | Sala gaming y VR",
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <Navbar />
        {children}
        <footer className="border-t border-white/10 px-4 py-8 text-center text-sm text-zinc-500">
          Doom Arena — Tu próxima partida empieza aquí.
        </footer>
      </body>
    </html>
  );
}
