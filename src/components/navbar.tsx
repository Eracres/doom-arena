import Link from "next/link";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-zinc-950/85 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3 font-black tracking-tight">
          <span className="grid size-10 place-items-center rounded-xl bg-fuchsia-600 text-xl shadow-lg shadow-fuchsia-600/30">
            D
          </span>
          <span className="text-lg">
            Doom <span className="text-fuchsia-400">Arena</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/#zonas"
            className="hidden rounded-full px-4 py-2 text-sm font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white sm:block"
          >
            Zonas
          </Link>
          <Link
            href="/login"
            className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            Entrar
          </Link>
          <Link
            href="/reservar"
            className="rounded-full bg-fuchsia-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500"
          >
            Reservar
          </Link>
        </div>
      </nav>
    </header>
  );
}
