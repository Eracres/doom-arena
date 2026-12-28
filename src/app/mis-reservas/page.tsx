import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { getDb, hasDatabaseUrl } from "@/db";
import { bookings, stations } from "@/db/schema";
import {
  bookingStatusLabels,
  formatBookingDate,
  formatBookingTime,
  formatPrice,
  stationTypeIcons,
  stationTypeLabels,
} from "@/lib/booking";
import { cancelBookingAction } from "@/lib/booking-actions";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ ok?: string; error?: string; booking?: string }>;

export default async function MisReservasPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/mis-reservas");
  }

  const params = await searchParams;
  const now = new Date();

  const rows = hasDatabaseUrl()
    ? await getDb()
        .select({
          id: bookings.id,
          startsAt: bookings.startsAt,
          endsAt: bookings.endsAt,
          status: bookings.status,
          totalPriceCents: bookings.totalPriceCents,
          notes: bookings.notes,
          stationName: stations.name,
          stationType: stations.type,
        })
        .from(bookings)
        .innerJoin(stations, eq(bookings.stationId, stations.id))
        .where(eq(bookings.userId, session.user.id))
        .orderBy(desc(bookings.startsAt))
        .limit(100)
    : [];

  const justCreated = params.booking
    ? rows.find((row) => row.id === params.booking)
    : undefined;

  const upcoming = rows.filter(
    (row) => row.status === "confirmed" && row.startsAt > now,
  );
  const rest = rows.filter(
    (row) => !(row.status === "confirmed" && row.startsAt > now),
  );

  const renderBooking = (row: (typeof rows)[number], cancellable: boolean) => (
    <article
      key={row.id}
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6"
    >
      <div>
        <h3 className="text-xl font-black">
          {stationTypeIcons[row.stationType]} {row.stationName}
        </h3>
        <p className="mt-1 text-zinc-400">
          {stationTypeLabels[row.stationType]} ·{" "}
          <span className="capitalize">{formatBookingDate(row.startsAt)}</span>
        </p>
        <p className="mt-1 font-bold text-zinc-200">
          {formatBookingTime(row.startsAt)}–{formatBookingTime(row.endsAt)} ·{" "}
          {formatPrice(row.totalPriceCents)}
        </p>
        {row.notes ? (
          <p className="mt-2 text-sm text-zinc-400">📝 {row.notes}</p>
        ) : null}
        <p
          className={
            row.status === "confirmed"
              ? "mt-2 inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300"
              : "mt-2 inline-block rounded-full bg-zinc-500/15 px-3 py-1 text-sm font-bold text-zinc-400"
          }
        >
          {bookingStatusLabels[row.status]}
        </p>
      </div>
      {cancellable ? (
        <form action={cancelBookingAction}>
          <input type="hidden" name="bookingId" value={row.id} />
          <button
            type="submit"
            className="rounded-full border border-red-400/40 px-5 py-2.5 font-bold text-red-200 transition hover:bg-red-500/15"
          >
            Cancelar reserva
          </button>
        </form>
      ) : null}
    </article>
  );

  return (
    <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <p className="font-bold uppercase tracking-[0.2em] text-fuchsia-400">
        Tu cuenta
      </p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">
        Hola{session.user.name ? `, ${session.user.name}` : ""}
      </h1>
      <p className="mt-4 leading-7 text-zinc-400">
        Has entrado como {session.user.email}. Aquí tienes tus reservas y
        puedes cancelar las próximas.
      </p>

      {params.ok === "created" ? (
        <p
          role="status"
          className="mt-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-emerald-200"
        >
          🎉 Reserva confirmada. ¡Nos vemos en la arena!
          {justCreated ? (
            <span className="mt-2 block font-bold">
              {stationTypeIcons[justCreated.stationType]}{" "}
              {justCreated.stationName} ·{" "}
              <span className="capitalize">
                {formatBookingDate(justCreated.startsAt)}
              </span>{" "}
              · {formatBookingTime(justCreated.startsAt)}–
              {formatBookingTime(justCreated.endsAt)} ·{" "}
              {formatPrice(justCreated.totalPriceCents)} (pago en sala)
            </span>
          ) : null}
        </p>
      ) : null}
      {params.ok === "cancelled" ? (
        <p
          role="status"
          className="mt-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-emerald-200"
        >
          Reserva cancelada correctamente.
        </p>
      ) : null}
      {params.error ? (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-red-200"
        >
          No se pudo cancelar esa reserva. Puede que ya haya empezado o que ya
          estuviera cancelada.
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/reservar"
          className="rounded-full bg-fuchsia-600 px-6 py-3 font-bold text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500"
        >
          Nueva reserva
        </Link>
        {session.user.role === "admin" ? (
          <Link
            href="/admin"
            className="rounded-full border border-fuchsia-400/50 px-6 py-3 font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/15"
          >
            Panel admin
          </Link>
        ) : null}
      </div>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Próximas reservas</h2>
        {upcoming.length > 0 ? (
          <div className="mt-4 grid gap-4">
            {upcoming.map((row) => renderBooking(row, true))}
          </div>
        ) : (
          <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <p className="text-4xl" aria-hidden="true">
              🎟️
            </p>
            <h3 className="mt-4 text-xl font-black">
              Todavía no tienes reservas próximas
            </h3>
            <p className="mt-2 leading-7 text-zinc-400">
              Reserva un puesto de PC, consolas, VR o simulador y aparecerá
              aquí.
            </p>
          </div>
        )}
      </section>

      {rest.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-2xl font-black">Historial</h2>
          <div className="mt-4 grid gap-4">
            {rest.map((row) => renderBooking(row, false))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
