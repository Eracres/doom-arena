import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";

export default async function MisReservasPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/mis-reservas");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-bold uppercase tracking-[0.2em] text-fuchsia-400">
        Tu cuenta
      </p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">
        Hola{session.user.name ? `, ${session.user.name}` : ""}
      </h1>
      <p className="mt-4 leading-7 text-zinc-400">
        Has entrado como {session.user.email}. Aquí verás tus reservas,
        podrás cancelarlas y consultar su estado en la siguiente fase.
      </p>
      <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <p className="text-4xl" aria-hidden="true">
          🎟️
        </p>
        <h2 className="mt-4 text-xl font-black">Todavía no hay reservas</h2>
        <p className="mt-2 leading-7 text-zinc-400">
          El calendario de disponibilidad llega en la siguiente fase. Mientras
          tanto, echa un vistazo a las zonas de la arena.
        </p>
        <Link
          href="/#zonas"
          className="mt-5 inline-flex rounded-full bg-fuchsia-600 px-6 py-3 font-bold text-white transition hover:bg-fuchsia-500"
        >
          Ver zonas
        </Link>
      </div>
    </main>
  );
}
