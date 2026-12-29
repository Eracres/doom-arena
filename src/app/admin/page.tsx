import { and, asc, eq, gt, gte, lt } from "drizzle-orm";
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
  madridHourToUtc,
  stationTypeLabels,
  todayInMadrid,
} from "@/lib/booking";
import { computeAdminMetrics } from "@/lib/metrics";
import {
  adminCancelBookingAction,
  createBlockedSlotAction,
  createStationAction,
  deleteBlockedSlotAction,
  toggleStationAction,
  updateStationAction,
} from "@/lib/booking-actions";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  ok?: string;
  error?: string;
  status?: string;
  date?: string;
  q?: string;
}>;

const okMessages: Record<string, string> = {
  cancelled: "Reserva cancelada correctamente.",
  blocked: "Bloqueo creado correctamente.",
  unblocked: "Bloqueo eliminado correctamente.",
  "station-created": "Estación creada correctamente.",
  "station-updated": "Estación actualizada correctamente.",
  "station-toggled": "Visibilidad de la estación actualizada.",
};

const errorMessages: Record<string, string> = {
  cancel: "No se pudo cancelar esa reserva.",
  block: "Revisa la fecha y las horas del bloqueo.",
  unblock: "No se pudo eliminar ese bloqueo.",
  station:
    "Revisa los datos de la estación: nombre, capacidad (1–50) y precio.",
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
          notes: bookings.notes,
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
        .select({
          id: stations.id,
          name: stations.name,
          type: stations.type,
          description: stations.description,
          capacity: stations.capacity,
          pricePerHourCents: stations.pricePerHourCents,
          isActive: stations.isActive,
        })
        .from(stations)
        .orderBy(asc(stations.type), asc(stations.name))
    : [];

  const metricRows = db
    ? await db
        .select({
          startsAt: bookings.startsAt,
          endsAt: bookings.endsAt,
          status: bookings.status,
          totalPriceCents: bookings.totalPriceCents,
          stationName: stations.name,
          stationType: stations.type,
        })
        .from(bookings)
        .innerJoin(stations, eq(bookings.stationId, stations.id))
        .where(
          and(
            gte(bookings.startsAt, madridHourToUtc(addDays(today, -29), 0)),
            lt(bookings.startsAt, madridHourToUtc(addDays(today, 7), 0)),
          ),
        )
    : [];
  const metrics = computeAdminMetrics(metricRows, today);
  const maxNext7 = Math.max(1, ...metrics.next7Days.map((day) => day.bookings));
  const percent = new Intl.NumberFormat("es-ES", {
    style: "percent",
    maximumFractionDigits: 0,
  });

  const confirmedUpcoming = bookingRows.filter(
    (row) => row.status === "confirmed",
  ).length;

  const statusFilter =
    params.status === "confirmed" || params.status === "cancelled"
      ? params.status
      : "";
  const dateFilter =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : "";
  const queryFilter = (params.q ?? "").trim().toLowerCase().slice(0, 80);
  const filteredBookings = bookingRows.filter((row) => {
    if (statusFilter && row.status !== statusFilter) return false;
    if (dateFilter && todayInMadrid(row.startsAt) !== dateFilter) return false;
    if (queryFilter) {
      const haystack =
        `${row.stationName} ${row.userName ?? ""} ${row.userEmail}`.toLowerCase();
      if (!haystack.includes(queryFilter)) return false;
    }
    return true;
  });
  const hasFilters = Boolean(statusFilter || dateFilter || queryFilter);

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
          ["🕹️", `${stationRows.filter((row) => row.isActive).length}/${stationRows.length}`, "Estaciones activas"],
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

      <section className="mt-10" aria-labelledby="metrics-title">
        <h2 id="metrics-title" className="text-2xl font-black">
          Métricas
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Hoy", metrics.today],
            ["Últimos 7 días", metrics.week],
            ["Este mes", metrics.month],
          ].map(([label, value]) => {
            const period = value as typeof metrics.today;
            return (
              <article
                key={label as string}
                className="rounded-3xl border border-white/10 bg-white/[0.03] p-6"
              >
                <h3 className="font-bold text-zinc-400">{label as string}</h3>
                <p className="mt-2 text-3xl font-black">
                  {period.bookings}{" "}
                  <span className="text-base font-bold text-zinc-400">
                    reservas
                  </span>
                </p>
                <p className="mt-1 font-bold text-emerald-300">
                  {formatPrice(period.revenueCents)} estimados
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <h3 className="font-black">Próximos 7 días</h3>
            <div
              className="mt-4 flex h-36 items-end gap-2"
              role="img"
              aria-label={metrics.next7Days
                .map((day) => `${day.date}: ${day.bookings} reservas`)
                .join(", ")}
            >
              {metrics.next7Days.map((day) => (
                <div
                  key={day.date}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="text-sm font-bold">{day.bookings}</span>
                  <div
                    className="w-full rounded-t-xl bg-fuchsia-500/80"
                    style={{
                      height: `${Math.max(6, (day.bookings / maxNext7) * 96)}px`,
                    }}
                  />
                  <span className="text-xs capitalize text-zinc-400">
                    {new Intl.DateTimeFormat("es-ES", {
                      weekday: "short",
                      timeZone: "Europe/Madrid",
                    }).format(new Date(`${day.date}T12:00:00Z`))}
                  </span>
                </div>
              ))}
            </div>
            <ul className="sr-only">
              {metrics.next7Days.map((day) => (
                <li key={day.date}>
                  {day.date}: {day.bookings} reservas,{" "}
                  {formatPrice(day.revenueCents)}
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <h3 className="font-black">Últimos 30 días</h3>
            <p className="mt-3 text-zinc-300">
              Cancelaciones:{" "}
              <strong>
                {metrics.cancellations30d} (
                {percent.format(metrics.cancellationRate30d)})
              </strong>
            </p>
            <p className="mt-2 text-zinc-300">
              Horas punta:{" "}
              <strong>
                {metrics.peakHours.length > 0
                  ? metrics.peakHours
                      .map(
                        (peak) =>
                          `${String(peak.hour).padStart(2, "0")}:00 (${peak.bookings})`,
                      )
                      .join(" · ")
                  : "sin datos todavía"}
              </strong>
            </p>
            {metrics.byType.length > 0 ? (
              <ul className="mt-4 grid gap-2">
                {metrics.byType.map((zone) => (
                  <li
                    key={zone.type}
                    className="flex justify-between gap-4 text-zinc-300"
                  >
                    <span>
                      {stationTypeIcons[zone.type]}{" "}
                      {stationTypeLabels[zone.type]}
                    </span>
                    <strong>
                      {zone.hours} h · {zone.bookings} reservas
                    </strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-zinc-400">
                Aún no hay reservas para calcular la ocupación por zona.
              </p>
            )}
            {metrics.topStations.length > 0 ? (
              <>
                <h4 className="mt-5 font-black">Estaciones más usadas</h4>
                <ul className="mt-2 grid gap-2">
                  {metrics.topStations.map((station) => (
                    <li
                      key={station.name}
                      className="flex justify-between gap-4 text-zinc-300"
                    >
                      <span>{station.name}</span>
                      <strong>
                        {station.hours} h · {station.bookings}
                      </strong>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </article>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Reservas próximas</h2>
        <form
          method="get"
          className="mt-4 grid gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:grid-cols-4"
        >
          <div>
            <label htmlFor="filter-q" className="font-bold">
              Buscar
            </label>
            <input
              id="filter-q"
              name="q"
              type="search"
              defaultValue={params.q ?? ""}
              placeholder="Cliente, correo o estación"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="filter-status" className="font-bold">
              Estado
            </label>
            <select
              id="filter-status"
              name="status"
              defaultValue={statusFilter}
              className={inputClass}
            >
              <option value="">Todos</option>
              <option value="confirmed">Confirmadas</option>
              <option value="cancelled">Canceladas</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-date" className="font-bold">
              Fecha
            </label>
            <input
              id="filter-date"
              name="date"
              type="date"
              defaultValue={dateFilter}
              className={inputClass}
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="rounded-full bg-fuchsia-600 px-5 py-3 font-bold text-white transition hover:bg-fuchsia-500"
            >
              Filtrar
            </button>
            {hasFilters ? (
              <a
                href="/admin"
                className="rounded-full border border-white/20 px-5 py-3 font-bold text-zinc-200 transition hover:bg-white/10"
              >
                Limpiar
              </a>
            ) : null}
          </div>
        </form>
        <p className="mt-3 text-sm text-zinc-500" role="status">
          {filteredBookings.length}{" "}
          {filteredBookings.length === 1 ? "reserva" : "reservas"}
          {hasFilters ? " con esos filtros" : " próximas"}.
        </p>
        {filteredBookings.length > 0 ? (
          <div className="mt-4 grid gap-4">
            {filteredBookings.map((row) => (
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
                  {row.notes ? (
                    <p className="mt-1 text-sm text-zinc-400">📝 {row.notes}</p>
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
            {hasFilters
              ? "Ninguna reserva coincide con esos filtros."
              : "No hay reservas próximas."}
          </p>
        )}
      </section>


      <section className="mt-10">
        <h2 className="text-2xl font-black">Estaciones</h2>
        <p className="mt-2 leading-7 text-zinc-400">
          Crea puestos nuevos, ajusta precios y capacidad, o desactiva una
          estación para que deje de aparecer en reservas sin borrar su
          historial.
        </p>

        <details className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <summary className="cursor-pointer font-black text-fuchsia-200">
            ➕ Nueva estación
          </summary>
          <form
            action={createStationAction}
            className="mt-5 grid gap-4 sm:grid-cols-2"
          >
            <div>
              <label htmlFor="new-station-name" className="font-bold">
                Nombre
              </label>
              <input
                id="new-station-name"
                name="name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                placeholder="PC Gaming 05"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="new-station-type" className="font-bold">
                Tipo
              </label>
              <select
                id="new-station-type"
                name="type"
                defaultValue="pc"
                className={inputClass}
              >
                {(
                  Object.entries(stationTypeLabels) as [
                    keyof typeof stationTypeLabels,
                    string,
                  ][]
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {stationTypeIcons[value]} {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="new-station-description" className="font-bold">
                Descripción
              </label>
              <input
                id="new-station-description"
                name="description"
                type="text"
                maxLength={300}
                placeholder="Qué incluye este puesto…"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="new-station-capacity" className="font-bold">
                Capacidad
              </label>
              <input
                id="new-station-capacity"
                name="capacity"
                type="number"
                min={1}
                max={50}
                defaultValue={1}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="new-station-price" className="font-bold">
                Precio por hora (€)
              </label>
              <input
                id="new-station-price"
                name="price"
                type="number"
                min={0}
                max={1000}
                step="0.50"
                defaultValue="6.00"
                required
                className={inputClass}
              />
            </div>
            <label className="flex items-center gap-3 font-bold sm:col-span-2">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked
                className="h-5 w-5 accent-fuchsia-500"
              />
              Activa y reservable
            </label>
            <button
              type="submit"
              className="rounded-full bg-fuchsia-600 px-6 py-3 font-black text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500 sm:col-span-2"
            >
              Crear estación
            </button>
          </form>
        </details>

        {stationRows.length > 0 ? (
          <div className="mt-4 grid gap-4">
            {stationRows.map((row) => (
              <article
                key={row.id}
                className="rounded-3xl border border-white/10 bg-white/[0.03] p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-black">
                      {stationTypeIcons[row.type]} {row.name}
                    </h3>
                    <p className="mt-1 text-zinc-400">
                      {stationTypeLabels[row.type]} · capacidad {row.capacity}{" "}
                      · {formatPrice(row.pricePerHourCents)}/hora
                    </p>
                    <p
                      className={
                        row.isActive
                          ? "mt-2 inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300"
                          : "mt-2 inline-block rounded-full bg-zinc-500/15 px-3 py-1 text-sm font-bold text-zinc-400"
                      }
                    >
                      {row.isActive ? "Activa" : "Desactivada"}
                    </p>
                  </div>
                  <form action={toggleStationAction}>
                    <input type="hidden" name="stationId" value={row.id} />
                    <button
                      type="submit"
                      className="rounded-full border border-white/20 px-5 py-2.5 font-bold text-zinc-200 transition hover:bg-white/10"
                    >
                      {row.isActive ? "Desactivar" : "Activar"}
                    </button>
                  </form>
                </div>
                <details className="mt-4">
                  <summary className="cursor-pointer font-bold text-fuchsia-200">
                    Editar estación
                  </summary>
                  <form
                    action={updateStationAction}
                    className="mt-4 grid gap-4 sm:grid-cols-2"
                  >
                    <input type="hidden" name="stationId" value={row.id} />
                    <div>
                      <label
                        htmlFor={`station-name-${row.id}`}
                        className="font-bold"
                      >
                        Nombre
                      </label>
                      <input
                        id={`station-name-${row.id}`}
                        name="name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        defaultValue={row.name}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`station-type-${row.id}`}
                        className="font-bold"
                      >
                        Tipo
                      </label>
                      <select
                        id={`station-type-${row.id}`}
                        name="type"
                        defaultValue={row.type}
                        className={inputClass}
                      >
                        {(
                          Object.entries(stationTypeLabels) as [
                            keyof typeof stationTypeLabels,
                            string,
                          ][]
                        ).map(([value, label]) => (
                          <option key={value} value={value}>
                            {stationTypeIcons[value]} {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`station-description-${row.id}`}
                        className="font-bold"
                      >
                        Descripción
                      </label>
                      <input
                        id={`station-description-${row.id}`}
                        name="description"
                        type="text"
                        maxLength={300}
                        defaultValue={row.description}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`station-capacity-${row.id}`}
                        className="font-bold"
                      >
                        Capacidad
                      </label>
                      <input
                        id={`station-capacity-${row.id}`}
                        name="capacity"
                        type="number"
                        min={1}
                        max={50}
                        defaultValue={row.capacity}
                        required
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`station-price-${row.id}`}
                        className="font-bold"
                      >
                        Precio por hora (€)
                      </label>
                      <input
                        id={`station-price-${row.id}`}
                        name="price"
                        type="number"
                        min={0}
                        max={1000}
                        step="0.50"
                        defaultValue={(row.pricePerHourCents / 100).toFixed(2)}
                        required
                        className={inputClass}
                      />
                    </div>
                    <label className="flex items-center gap-3 font-bold sm:col-span-2">
                      <input
                        type="checkbox"
                        name="isActive"
                        defaultChecked={row.isActive}
                        className="h-5 w-5 accent-fuchsia-500"
                      />
                      Activa y reservable
                    </label>
                    <button
                      type="submit"
                      className="rounded-full bg-fuchsia-600 px-6 py-3 font-black text-white transition hover:bg-fuchsia-500 sm:col-span-2"
                    >
                      Guardar cambios
                    </button>
                  </form>
                </details>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-zinc-400">
            Todavía no hay estaciones. Crea la primera con el formulario de
            arriba.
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
