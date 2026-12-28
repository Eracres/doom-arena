import type { BookingStatus, StationType } from "@/db/schema";

export const TIME_ZONE = "Europe/Madrid";
export const OPEN_HOUR = 10;
export const CLOSE_HOUR = 23;
export const MAX_DURATION_HOURS = 4;
export const MAX_ADVANCE_DAYS = 30;

export const stationTypeLabels: Record<StationType, string> = {
  pc: "PC Gaming",
  console: "Consolas",
  vr: "Realidad virtual",
  simulator: "Simuladores",
};

export const stationTypeIcons: Record<StationType, string> = {
  pc: "🖥️",
  console: "🎮",
  vr: "🥽",
  simulator: "🏎️",
};

export const bookingStatusLabels: Record<BookingStatus, string> = {
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Completada",
  no_show: "No presentado",
};

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

/** Fecha de hoy en Madrid como YYYY-MM-DD. */
export function todayInMadrid(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function addDays(dateString: string, days: number): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/**
 * Instante UTC correspondiente a una hora en punto de Europe/Madrid
 * en la fecha indicada. Tiene en cuenta el horario de verano.
 */
export function madridHourToUtc(dateString: string, hour: number): Date {
  const [year, month, day] = dateString.split("-").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, 0, 0);

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(guess));

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }

  const asIfUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second,
  );
  const offset = asIfUtc - guess;
  return new Date(guess - offset);
}

export function formatBookingDate(date: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatBookingTime(date: Date): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function overlaps(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
): boolean {
  return startA < endB && endA > startB;
}

/** Precio total de una reserva en céntimos. */
export function calculatePriceCents(
  pricePerHourCents: number,
  durationHours: number,
): number {
  return pricePerHourCents * durationHours;
}

export type BookingSlotInput = {
  date: string;
  startHour: number;
  durationHours: number;
  /** Fecha de hoy en Madrid (YYYY-MM-DD); inyectable para tests. */
  today: string;
};

/**
 * Valida fecha, hora y duración de una reserva. Devuelve un código de
 * error o null si el hueco es válido (sin comprobar disponibilidad).
 */
export function validateBookingSlot(
  input: BookingSlotInput,
): "invalid-date" | "out-of-range" | "invalid-hour" | "invalid-duration" | null {
  const { date, startHour, durationHours, today } = input;
  if (!isValidDateString(date)) return "invalid-date";
  if (date < today || date > addDays(today, MAX_ADVANCE_DAYS)) {
    return "out-of-range";
  }
  if (
    !Number.isInteger(startHour) ||
    startHour < OPEN_HOUR ||
    startHour >= CLOSE_HOUR
  ) {
    return "invalid-hour";
  }
  if (
    !Number.isInteger(durationHours) ||
    durationHours < 1 ||
    durationHours > MAX_DURATION_HOURS ||
    startHour + durationHours > CLOSE_HOUR
  ) {
    return "invalid-duration";
  }
  return null;
}

/**
 * ¿Es este error la violación de la constraint de exclusión anti-solapes
 * de PostgreSQL (código 23P01)? Neon/Drizzle pueden anidar la causa.
 */
export function isExclusionViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (typeof current === "object") {
      const record = current as Record<string, unknown>;
      if (record.code === "23P01") return true;
      if (
        typeof record.message === "string" &&
        record.message.includes("bookings_no_overlap")
      ) {
        return true;
      }
      current = record.cause;
    } else {
      return false;
    }
  }
  return false;
}
