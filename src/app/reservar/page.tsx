import { and, asc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { getDb, hasDatabaseUrl } from "@/db";
import { blockedSlots, bookings, stations } from "@/db/schema";
import {
  addDays,
  CLOSE_HOUR,
  formatPrice,
  isValidDateString,
  madridHourToUtc,
  MAX_ADVANCE_DAYS,
  MAX_DURATION_HOURS,
  OPEN_HOUR,
  overlaps,
  stationTypeIcons,
  stationTypeLabels,
  todayInMadrid,
} from "@/lib/booking";
import { createBookingAction } from "@/lib/booking-actions";

export const dynamic = "force-dynamic";

const errorMessages: Record<string, string> = {
  config: "La base de datos todavía no está configurada. Inténtalo más tarde.",
  invalid: "Revisa la estación, la fecha, la hora y la duración elegidas.",
  past: "Esa hora ya ha pasado. Elige un hueco a partir de ahora.",
  station: "Esa estación ya no está disponible. Elige otra.",
  overlap: "Ese hueco acaba de ocuparse o está bloqueado. Elige otra hora.",
};

type SearchParams = Promise<{
  station?: string;
  date?: string;
  duration?: string;
  error?: string;
}>;

export default async function ReservarPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/reservar");
  }

  const params = await searchParams;
  const today = todayInMadrid();
  const maxDate = addDays(today, MAX_ADVANCE_DAYS);
  const date =
    params.date &&
    isValidDateString(params.date) &&
    params.date >= today &&
    params.date <= maxDate
      ? params.date
      : today;
  const durationValue = Number(params.duration ?? "1");
  const duration =
    Number.isInteger(durationValue) &&
    durationValue >= 1 &&
    durationValue <= MAX_DURATION_HOURS
      ? durationValue
      : 1;
  const error = params.error ? errorMessages[params.error] : undefined;

  if (!hasDatabaseUrl()) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-4xl font-black tracking-tight">Reservar</h1>
        <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-200">
          La base de datos todavía no está configurada, así que aún no se
          puede reservar.
        </p>
      </main>
    );
  }

  const db = getDb();
  const stationRows = await db
    .select()
    .from(stations)
    .where(eq(stations.isActive, true))
    .orderBy(asc(stations.type), asc(stations.name));

  const station =
    stationRows.find((row) => row.id === params.station) ?? stationRows[0];

  const dayStart = madridHourToUtc(date, OPEN_HOUR);
  const dayEnd = madridHourToUtc(date, CLOSE_HOUR);
  const now = new Date();

  let busy: { startsAt: Date; endsAt: Date }[] = [];
  if (station) {
    const bookingRows = await db
      .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .where(
        and(
          eq(bookings.stationId, station.id),
          eq(bookings.status, "confirmed"),
          lt(bookings.startsAt, dayEnd),
          gt(bookings.endsAt, dayStart),
        ),
      );
    const blockedRows = await db
      .select({ startsAt: blockedSlots.startsAt, endsAt: blockedSlots.endsAt })
      .from(blockedSlots)
      .where(
        and(
          or(
            eq(blockedSlots.stationId, station.id),
            isNull(blockedSlots.stationId),
          ),
          lt(blockedSlots.startsAt, dayEnd),
          gt(blockedSlots.endsAt, dayStart),
        ),
      );
    busy = [...bookingRows, ...blockedRows];
  }

  const slots = Array.from(
    { length: CLOSE_HOUR - OPEN_HOUR },
    (_, index) => OPEN_HOUR + index,
  ).map((hour) => {
    const startsAt = madridHourToUtc(date, hour);
    const endsAt = madridHourToUtc(date, hour + duration);
    const available =
      hour + duration <= CLOSE_HOUR &&
      startsAt > now &&
      !busy.some((item) =>
        overlaps(startsAt, endsAt, item.startsAt, item.endsAt),
      );
    return { hour, available };
  });
  const hasAvailable = slots.some((slot) => slot.available);

  const inputClass =
    "mt-2 w-full rounded-xl border border-white/15 bg-zinc-900 px-4 py-3 text-white outline-none transition focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-500/40";

  return (
    <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <p className="font-bold uppercase tracking-[0.2em] text-fuchsia-400">
        Reservas
      </p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">
        Reserva tu sesión
      </h1>
      <p className="mt-4 leading-7 text-zinc-400">
        Horario de la sala: {OPEN_HOUR}:00–{CLOSE_HOUR}:00. Elige estación,
        fecha y duración para ver los huecos libres en tiempo real.
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-red-200"
        >
          {error}
        </p>
      ) : null}

      {!station ? (
        <p className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-zinc-300">
          Todavía no hay estaciones activas para reservar.
        </p>
      ) : (
        <>
          <form
            method="get"
            className="mt-8 grid gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:grid-cols-3"
          >
            <div>
              <label htmlFor="station" className="font-bold">
                Estación
              </label>
              <select
                id="station"
                name="station"
                defaultValue={station.id}
                className={inputClass}
              >
                {stationRows.map((row) => (
                  <option key={row.id} value={row.id}>
                    {stationTypeIcons[row.type]} {row.name} ·{" "}
                    {formatPrice(row.pricePerHourCents)}/h
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="date" className="font-bold">
                Fecha
              </label>
              <input
                id="date"
                name="date"
                type="date"
                min={today}
                max={maxDate}
                defaultValue={date}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="duration" className="font-bold">
                Duración
              </label>
              <select
                id="duration"
                name="duration"
                defaultValue={String(duration)}
                className={inputClass}
              >
                {[1, 2, 3, 4].map((hours) => (
                  <option key={hours} value={hours}>
                    {hours} {hours === 1 ? "hora" : "horas"}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-full border border-fuchsia-400/50 px-6 py-3 font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/15 sm:col-span-3"
            >
              Ver disponibilidad
            </button>
          </form>

          <section className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <h2 className="text-2xl font-black">
              {stationTypeIcons[station.type]} {station.name}
            </h2>
            <p className="mt-2 text-zinc-400">
              {stationTypeLabels[station.type]} · capacidad {station.capacity}{" "}
              · {formatPrice(station.pricePerHourCents)}/hora · total{" "}
              <strong className="text-white">
                {formatPrice(station.pricePerHourCents * duration)}
              </strong>{" "}
              por {duration} {duration === 1 ? "hora" : "horas"}
            </p>
            {station.description ? (
              <p className="mt-2 leading-7 text-zinc-400">
                {station.description}
              </p>
            ) : null}

            {hasAvailable ? (
              <form action={createBookingAction} className="mt-6">
                <input type="hidden" name="stationId" value={station.id} />
                <input type="hidden" name="date" value={date} />
                <input type="hidden" name="duration" value={duration} />
                <fieldset>
                  <legend className="font-bold">Hora de inicio</legend>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {slots.map((slot) => (
                      <label
                        key={slot.hour}
                        className={
                          slot.available
                            ? "cursor-pointer rounded-xl border border-white/15 bg-zinc-900 px-3 py-3 text-center font-bold transition has-checked:border-fuchsia-400 has-checked:bg-fuchsia-600 has-checked:text-white hover:border-fuchsia-400/60"
                            : "cursor-not-allowed rounded-xl border border-white/5 bg-zinc-900/50 px-3 py-3 text-center font-bold text-zinc-600 line-through"
                        }
                      >
                        <input
                          type="radio"
                          name="startHour"
                          value={slot.hour}
                          required={slot.available}
                          disabled={!slot.available}
                          className="sr-only"
                        />
                        {String(slot.hour).padStart(2, "0")}:00
                        <span className="sr-only">
                          {slot.available ? " disponible" : " no disponible"}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="mt-6">
                  <label htmlFor="notes" className="font-bold">
                    Notas para la sala (opcional)
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    maxLength={300}
                    rows={3}
                    placeholder="Cumpleaños, necesito mando extra, llegamos 5 minutos tarde…"
                    className={inputClass}
                  />
                </div>
                <button
                  type="submit"
                  className="mt-6 w-full rounded-full bg-fuchsia-600 px-6 py-4 font-black text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500 sm:w-auto"
                >
                  Confirmar reserva ·{" "}
                  {formatPrice(station.pricePerHourCents * duration)}
                </button>
                <p className="mt-3 text-sm text-zinc-500">
                  Sin pago online por ahora: pagas en la sala.
                </p>
              </form>
            ) : (
              <p className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-200">
                No quedan huecos de {duration}{" "}
                {duration === 1 ? "hora" : "horas"} en esta estación para la
                fecha elegida. Prueba otra estación, otra fecha o una duración
                menor.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
