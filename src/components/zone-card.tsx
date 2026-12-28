import Link from "next/link";
import type { Zone } from "@/data/zones";

export function ZoneCard({ zone }: { zone: Zone }) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] transition hover:-translate-y-1 hover:border-fuchsia-400/40">
      <div className={`bg-gradient-to-br ${zone.accent} p-6`}>
        <div className="text-5xl" aria-hidden="true">
          {zone.icon}
        </div>
        <h3 className="mt-5 text-2xl font-black">{zone.name}</h3>
        <p className="mt-2 min-h-20 leading-7 text-zinc-300">
          {zone.description}
        </p>
      </div>

      <div className="flex items-end justify-between gap-4 p-6">
        <div>
          <p className="text-sm text-zinc-400">{zone.capacity}</p>
          <p className="mt-1 text-2xl font-black">
            {zone.pricePerHour} €
            <span className="text-sm font-semibold text-zinc-400"> / hora</span>
          </p>
        </div>
        <Link
          href={`/reservar?zona=${zone.id}`}
          className="rounded-full bg-white px-4 py-2 text-sm font-bold text-zinc-950 transition group-hover:bg-fuchsia-500 group-hover:text-white"
        >
          Reservar
        </Link>
      </div>
    </article>
  );
}
