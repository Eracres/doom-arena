/**
 * Agregación pura de métricas del panel admin.
 * Sin dependencias de base de datos: recibe filas ya consultadas y
 * la fecha de hoy en Madrid, para poder testearla con node:test.
 */

export type MetricBooking = {
  startsAt: Date;
  endsAt: Date;
  status: "confirmed" | "cancelled" | "completed" | "no_show";
  totalPriceCents: number;
  stationName: string;
  stationType: "pc" | "console" | "vr" | "simulator";
};

export type PeriodMetric = { bookings: number; revenueCents: number };

export type AdminMetrics = {
  today: PeriodMetric;
  week: PeriodMetric;
  month: PeriodMetric;
  cancellations30d: number;
  cancellationRate30d: number;
  byType: { type: MetricBooking["stationType"]; hours: number; bookings: number }[];
  topStations: { name: string; hours: number; bookings: number }[];
  peakHours: { hour: number; bookings: number }[];
  next7Days: { date: string; bookings: number; revenueCents: number }[];
};

const TIME_ZONE = "Europe/Madrid";

export function madridDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function madridHour(date: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date),
  );
}

function addDaysKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function isRevenue(status: MetricBooking["status"]): boolean {
  return status === "confirmed" || status === "completed";
}

function period(
  rows: MetricBooking[],
  fromKey: string,
  toKeyExclusive: string,
): PeriodMetric {
  const inPeriod = rows.filter((row) => {
    const key = madridDateKey(row.startsAt);
    return key >= fromKey && key < toKeyExclusive && isRevenue(row.status);
  });
  return {
    bookings: inPeriod.length,
    revenueCents: inPeriod.reduce((sum, row) => sum + row.totalPriceCents, 0),
  };
}

export function computeAdminMetrics(
  rows: MetricBooking[],
  todayKey: string,
): AdminMetrics {
  const tomorrow = addDaysKey(todayKey, 1);
  const weekStart = addDaysKey(todayKey, -6);
  const monthStart = `${todayKey.slice(0, 8)}01`;
  const last30Start = addDaysKey(todayKey, -29);

  const last30 = rows.filter((row) => {
    const key = madridDateKey(row.startsAt);
    return key >= last30Start && key < tomorrow;
  });
  const cancellations30d = last30.filter(
    (row) => row.status === "cancelled",
  ).length;

  const revenueRows30 = last30.filter((row) => isRevenue(row.status));

  const typeMap = new Map<
    MetricBooking["stationType"],
    { hours: number; bookings: number }
  >();
  const stationMap = new Map<string, { hours: number; bookings: number }>();
  const hourMap = new Map<number, number>();

  for (const row of revenueRows30) {
    const hours = (row.endsAt.getTime() - row.startsAt.getTime()) / 3_600_000;
    const typeEntry = typeMap.get(row.stationType) ?? { hours: 0, bookings: 0 };
    typeEntry.hours += hours;
    typeEntry.bookings += 1;
    typeMap.set(row.stationType, typeEntry);

    const stationEntry = stationMap.get(row.stationName) ?? {
      hours: 0,
      bookings: 0,
    };
    stationEntry.hours += hours;
    stationEntry.bookings += 1;
    stationMap.set(row.stationName, stationEntry);

    const hour = madridHour(row.startsAt);
    hourMap.set(hour, (hourMap.get(hour) ?? 0) + 1);
  }

  const next7Days = Array.from({ length: 7 }, (_, index) => {
    const date = addDaysKey(todayKey, index);
    const dayRows = rows.filter(
      (row) => madridDateKey(row.startsAt) === date && isRevenue(row.status),
    );
    return {
      date,
      bookings: dayRows.length,
      revenueCents: dayRows.reduce((sum, row) => sum + row.totalPriceCents, 0),
    };
  });

  return {
    today: period(rows, todayKey, tomorrow),
    week: period(rows, weekStart, tomorrow),
    month: period(rows, monthStart, tomorrow),
    cancellations30d,
    cancellationRate30d:
      last30.length > 0 ? cancellations30d / last30.length : 0,
    byType: [...typeMap.entries()]
      .map(([type, value]) => ({ type, ...value }))
      .sort((a, b) => b.hours - a.hours),
    topStations: [...stationMap.entries()]
      .map(([name, value]) => ({ name, ...value }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 5),
    peakHours: [...hourMap.entries()]
      .map(([hour, bookings]) => ({ hour, bookings }))
      .sort((a, b) => b.bookings - a.bookings || a.hour - b.hour)
      .slice(0, 3),
    next7Days,
  };
}
