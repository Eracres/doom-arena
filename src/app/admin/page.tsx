import { redirect } from "next/navigation";
import { getSession } from "@/auth";

export default async function AdminPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }
  if (session.user.role !== "admin") {
    redirect("/mis-reservas");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="font-bold uppercase tracking-[0.2em] text-fuchsia-400">
        Administración
      </p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">
        Panel de Doom Arena
      </h1>
      <p className="mt-4 leading-7 text-zinc-400">
        Has entrado como administrador ({session.user.email}). Las reservas
        del día, la gestión de estaciones y los bloqueos de horarios llegarán
        en la fase del panel admin.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          ["📅", "Reservas del día"],
          ["🕹️", "Estaciones"],
          ["🚧", "Bloqueos"],
        ].map(([icon, label]) => (
          <article
            key={label}
            className="rounded-3xl border border-white/10 bg-white/[0.03] p-6"
          >
            <p className="text-3xl" aria-hidden="true">
              {icon}
            </p>
            <h2 className="mt-3 font-black">{label}</h2>
            <p className="mt-1 text-sm text-zinc-500">Próxima fase</p>
          </article>
        ))}
      </div>
    </main>
  );
}
