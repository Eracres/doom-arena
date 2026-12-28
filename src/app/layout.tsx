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

export const metadata: Metadata = {
  title: "Doom Arena | Sala gaming y VR",
  description:
    "Reserva puestos PC gaming, consolas, realidad virtual y simuladores en Doom Arena.",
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
