import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative overflow-hidden px-4 py-24 sm:px-6">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(217,70,239,0.22),transparent_45%)]"
      />
      <div className="relative mx-auto max-w-xl text-center">
        <p className="text-7xl" aria-hidden="true">
          👾
        </p>
        <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">
          404 — Nivel no encontrado
        </h1>
        <p className="mt-4 text-lg leading-8 text-zinc-300">
          Esta pantalla no existe en Doom Arena. Quizá el enlace está roto o
          la partida ya terminó.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-full bg-fuchsia-600 px-7 py-3.5 font-bold shadow-xl shadow-fuchsia-600/25 transition hover:bg-fuchsia-500"
          >
            Volver al inicio
          </Link>
          <Link
            href="/reservar"
            className="rounded-full border border-white/15 bg-white/5 px-7 py-3.5 font-bold transition hover:bg-white/10"
          >
            Reservar una sesión
          </Link>
        </div>
      </div>
    </main>
  );
}
