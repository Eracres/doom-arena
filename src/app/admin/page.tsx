import { asc, eq, gt } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { getDb, hasDatabaseUrl } from "@/db";
import { blockedSlots, bookings, stations, users } from "@/db/schema";
import {
  addDays,
  bookingStatusLabels,
  CLOSE_HOUR,
  formatBookingDate,
  formatBookingTime,
  formatPrice,
  OPEN_HOUR,
  stationTypeIcons,
  todayInMadrid,
} from "@/lib/booking";
import {
  adminCancelBookingAction,
  createBlockedSlotAction,
  deleteBlockedSlotAction,
} from "@/lib/booking-actions";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ ok?: string; error?: string }>;

const okMessages: Record<string, string> = {
  cancelled: "Reserva cancelada correctamente.",
  blocked: "Bloqueo creado correctamente.",
  unblocked: "Bloqueo eliminado correctamente.",
};

const errorMessages: Record<string, string> = {
  cancel: "No se pudo cancelar esa reserva.",
  block: "Revisa la fecha y las horas del bloqueo.",
  unblock: "No se pudo eliminar ese bloqueo.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }
  if (session.user.role !== "admin") {
    redirect("/mis-reservas");
  }

  const params = await searchParams;
  const now = new Date();
  const today = todayInMadrid();

  const db = hasDatabaseUrl() ? getDb() : null;

  const bookingRows = db
    ? await db
        .select({
          id: bookings.id,
          startsAt: bookings.startsAt,
          endsAt: bookings.endsAt,
          status: bookings.status,
          totalPriceCents: bookings.totalPriceCents,
          stationName: stations.name,
          stationType: stations.type,
          userName: users.name,
          userEmail: users.email,
        })
        .from(bookings)
        .innerJoin(stations, eq(bookings.stationId, stations.id))
        .innerJoin(users, eq(bookings.userId, users.id))
        .where(gt(bookings.endsAt, now))
        .orderBy(asc(bookings.startsAt))
        .limit(100)
    : [];

  const blockedRows = db
    ? await db
        .select({
          id: blockedSlots.id,
          startsAt: blockedSlots.startsAt,
          endsAt: blockedSlots.endsAt,
          reason: blockedSlots.reason,
          stationName: stations.name,
        })
        .from(blockedSlots)
        .leftJoin(stations, eq(blockedSlots.stationId, stations.id))
        .where(gt(blockedSlots.endsAt, now))
        .orderBy(asc(blockedSlots.startsAt))
        .limit(100)
    : [];

  const stationRows = db
    ? await db
        .select({ id: stations.id, name: stations.name, type: stations.type })
        .from(stations)
        .orderBy(asc(stations.type), asc(stations.name))
    : [];

  const confirmedUpcoming = bookingRows.filter(
    (row) => row.status === "confirmed",
  ).length;

  const inputClass =
    "mt-2 w-full rounded-xl border border-white/15 bg-zinc-900 px-4 py-3 text-white outline-none transition focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-500/40";
  const hours = Array.from(
    { length: CLOSE_HOUR - OPEN_HOUR + 1 },
    (_, index) => OPEN_HOUR + index,
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <p className="font-bold uppercase tracking-[0.2em] text-fuchsia-400">
        Administración
      </p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">
        Panel de Doom Arena
      </h1>
      <p className="mt-4 leading-7 text-zinc-400">
        Has entrado como administrador ({session.user.email}). Gestiona las
        reservas próximas y bloquea horarios de mantenimiento o eventos.
      </p>

      {params.ok && okMessages[params.ok] ? (
        <p
          role="status"
          className="mt-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-emerald-200"
        >
          {okMessages[params.ok]}
        </p>
      ) : null}
      {params.error && errorMessages[params.error] ? (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-red-200"
        >
          {errorMessages[params.error]}
        </p>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          ["📅", `${confirmedUpcoming}`, "Reservas confirmadas próximas"],
          ["🕹️", `${stationRows.length}`, "Estaciones"],
          ["🚧", `${blockedRows.length}`, "Bloqueos próximos"],
        ].map(([icon, value, label]) => (
          <article
            key={label}
            className="rounded-3xl border border-white/10 bg-white/[0.03] p-6"
          >
            <p className="text-3xl" aria-hidden="true">
              {icon}
            </p>
            <p className="mt-3 text-3xl font-black">{value}</p>
            <h2 className="mt-1 font-bold text-zinc-400">{label}</h2>
          </article>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Reservas próximas</h2>
        {bookingRows.length > 0 ? (
          <div className="mt-4 grid gap-4">
            {bookingRows.map((row) => (
              <article
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6"
              >
                <div>
                  <h3 className="text-xl font-black">
                    {stationTypeIcons[row.stationType]} {row.stationName}
                  </h3>
                  <p className="mt-1 capitalize text-zinc-400">
                    {formatBookingDate(row.startsAt)} ·{" "}
                    {formatBookingTime(row.startsAt)}–
                    {formatBookingTime(row.endsAt)} ·{" "}
                    {formatPrice(row.totalPriceCents)}
                  </p>
                  <p className="mt-1 text-zinc-400">
                    {row.userName ?? "Sin nombre"} ({row.userEmail})
                  </p>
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
                {row.status === "confirmed" ? (
                  <form action={adminCancelBookingAction}>
                    <input type="hidden" name="bookingId" value={row.id} />
                    <button
                      type="submit"
                      className="rounded-full border border-red-400/40 px-5 py-2.5 font-bold text-red-200 transition hover:bg-red-500/15"
                    >
                      Cancelar
                    </button>
                  </form>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-zinc-400">
            No hay reservas próximas.
          </p>
        )}
      </section>

      <section className="mt-10 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="text-2xl font-black">Bloquear horario</h2>
        <p className="mt-2 leading-7 text-zinc-400">
          Bloquea una estación concreta o toda la sala, por ejemplo por
          mantenimiento o un evento privado.
        </p>
        <form
          action={createBlockedSlotAction}
          className="mt-5 grid gap-4 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="block-station" className="font-bold">
              Alcance
            </label>
            <select
              id="block-station"
              name="stationId"
              defaultValue=""
              className={inputClass}
            >
              <option value="">Toda la sala</option>
              {stationRows.map((row) => (
                <option key={row.id} value={row.id}>
                  {stationTypeIcons[row.type]} {row.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="block-date" className="font-bold">
              Fecha
            </label>
            <input
              id="block-date"
              name="date"
              type="date"
              min={today}
              max={addDays(today, 365)}
              defaultValue={today}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="block-start" className="font-bold">
              Desde
            </label>
            <select
              id="block-start"
              name="startHour"
              defaultValue={String(OPEN_HOUR)}
              className={inputClass}
            >
              {hours.slice(0, -1).map((hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="block-end" className="font-bold">
              Hasta
            </label>
            <select
              id="block-end"
              name="endHour"
              defaultValue={String(CLOSE_HOUR)}
              className={inputClass}
            >
              {hours.slice(1).map((hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="block-reason" className="font-bold">
              Motivo (opcional)
            </label>
            <input
              id="block-reason"
              name="reason"
              type="text"
              maxLength={200}
              placeholder="Mantenimiento, evento privado…"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-fuchsia-600 px-6 py-3 font-black text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500 sm:col-span-2"
          >
            Crear bloqueo
          </button>
        </form>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Bloqueos próximos</h2>
        {blockedRows.length > 0 ? (
          <div className="mt-4 grid gap-4">
            {blockedRows.map((row) => (
              <article
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6"
              >
                <div>
                  <h3 className="text-xl font-black">
                    🚧 {row.stationName ?? "Toda la sala"}
                  </h3>
                  <p className="mt-1 capitalize text-zinc-400">
                    {formatBookingDate(row.startsAt)} ·{" "}
                    {formatBookingTime(row.startsAt)}–
                    {formatBookingTime(row.endsAt)}
                  </p>
                  {row.reason ? (
                    <p className="mt-1 text-zinc-400">{row.reason}</p>
                  ) : null}
                </div>
                <form action={deleteBlockedSlotAction}>
                  <input type="hidden" name="blockedSlotId" value={row.id} />
                  <button
                    type="submit"
                    className="rounded-full border border-white/20 px-5 py-2.5 font-bold text-zinc-200 transition hover:bg-white/10"
                  >
                    Eliminar bloqueo
                  </button>
                </form>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-zinc-400">
            No hay bloqueos próximos.
          </p>
        )}
      </section>
    </main>
  );
}
