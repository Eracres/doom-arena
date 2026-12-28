import Link from "next/link";
import { ZoneCard } from "@/components/zone-card";
import { zones } from "@/data/zones";

const steps = [
  {
    title: "Elige tu zona",
    description: "PC, consolas, VR o simuladores. Tú decides cómo jugar.",
  },
  {
    title: "Reserva tu hora",
    description: "Consulta la disponibilidad y bloquea tu sesión en segundos.",
  },
  {
    title: "Ven y juega",
    description: "Llega, identifícate y entra directamente en la partida.",
  },
];

export default function HomePage() {
  return (
    <main>
      <section className="relative overflow-hidden px-4 py-20 sm:px-6 sm:py-28">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(217,70,239,0.28),transparent_35%),radial-gradient(circle_at_80%_10%,rgba(34,211,238,0.2),transparent_32%)]"
        />
        <div className="relative mx-auto max-w-6xl text-center">
          <p className="mx-auto inline-flex rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-4 py-1.5 text-sm font-bold text-fuchsia-200">
            Sala gaming · VR · Simuladores
          </p>
          <h1 className="mx-auto mt-7 max-w-4xl text-5xl font-black tracking-tight sm:text-7xl">
            Tu próxima partida empieza en{" "}
            <span className="bg-gradient-to-r from-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
              Doom Arena
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-zinc-300">
            Reserva tu puesto, entra en mundos virtuales o pisa el acelerador.
            Sin esperas, sin complicaciones: elige hora y a jugar.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href="/reservar"
              className="rounded-full bg-fuchsia-600 px-7 py-3.5 font-bold shadow-xl shadow-fuchsia-600/25 transition hover:bg-fuchsia-500"
            >
              Reservar ahora
            </Link>
            <Link
              href="#zonas"
              className="rounded-full border border-white/15 bg-white/5 px-7 py-3.5 font-bold transition hover:bg-white/10"
            >
              Ver zonas
            </Link>
          </div>
        </div>
      </section>

      <section id="zonas" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <p className="font-bold uppercase tracking-[0.2em] text-fuchsia-400">
            Experiencias
          </p>
          <h2 className="mt-3 text-4xl font-black tracking-tight">
            Elige cómo quieres jugar
          </h2>
          <p className="mt-4 leading-7 text-zinc-400">
            Cuatro zonas pensadas para partidas rápidas, sesiones con amigos y
            experiencias que no caben en tu salón.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {zones.map((zone) => (
            <ZoneCard key={zone.id} zone={zone} />
          ))}
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.03] px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-4xl font-black tracking-tight">
            Reservar es así de fácil
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <article
                key={step.title}
                className="rounded-3xl border border-white/10 bg-zinc-950/70 p-6"
              >
                <span className="grid size-11 place-items-center rounded-full bg-fuchsia-600 font-black">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-xl font-black">{step.title}</h3>
                <p className="mt-2 leading-7 text-zinc-400">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 text-center sm:px-6">
        <h2 className="mx-auto max-w-3xl text-4xl font-black tracking-tight sm:text-5xl">
          ¿Listo para entrar en la arena?
        </h2>
        <p className="mx-auto mt-4 max-w-xl leading-7 text-zinc-400">
          Crea tu cuenta, elige tu experiencia y guarda tu próxima sesión.
        </p>
        <Link
          href="/reservar"
          className="mt-8 inline-flex rounded-full bg-white px-7 py-3.5 font-bold text-zinc-950 transition hover:bg-fuchsia-500 hover:text-white"
        >
          Empezar reserva
        </Link>
      </section>
    </main>
  );
}
