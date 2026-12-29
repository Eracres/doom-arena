import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  computeAdminMetrics,
  madridDateKey,
  type MetricBooking,
} from "../src/lib/metrics.ts";

function booking(
  startsAt: string,
  overrides: Partial<MetricBooking> = {},
): MetricBooking {
  const start = new Date(startsAt);
  return {
    startsAt: start,
    endsAt: new Date(start.getTime() + 2 * 3_600_000),
    status: "confirmed",
    totalPriceCents: 1200,
    stationName: "PC Gaming 01",
    stationType: "pc",
    ...overrides,
  };
}

describe("métricas del admin", () => {
  test("madridDateKey usa la fecha de Madrid", () => {
    // 23:30 UTC en invierno = 00:30 del día siguiente en Madrid.
    assert.equal(madridDateKey(new Date("2026-01-15T23:30:00Z")), "2026-01-16");
  });

  test("periodos, ingresos y cancelaciones", () => {
    const rows = [
      booking("2026-12-29T10:00:00Z"), // hoy 11:00 Madrid
      booking("2026-12-29T17:00:00Z", { status: "cancelled" }),
      booking("2026-12-25T10:00:00Z", { totalPriceCents: 2800 }),
      booking("2026-12-02T10:00:00Z", { status: "completed" }),
      booking("2026-11-20T10:00:00Z"), // fuera de mes y de 30 días
    ];
    const metrics = computeAdminMetrics(rows, "2026-12-29");
    assert.deepEqual(metrics.today, { bookings: 1, revenueCents: 1200 });
    assert.deepEqual(metrics.week, { bookings: 2, revenueCents: 4000 });
    assert.deepEqual(metrics.month, { bookings: 3, revenueCents: 5200 });
    assert.equal(metrics.cancellations30d, 1);
    assert.equal(metrics.cancellationRate30d, 0.25);
  });

  test("ocupación por zona, estaciones y horas punta", () => {
    const rows = [
      booking("2026-12-28T17:00:00Z"), // 18:00 Madrid, 2 h
      booking("2026-12-28T17:00:00Z", {
        stationName: "VR 01",
        stationType: "vr",
      }),
      booking("2026-12-27T09:00:00Z"), // 10:00 Madrid
    ];
    const metrics = computeAdminMetrics(rows, "2026-12-29");
    assert.equal(metrics.byType[0].hours, 4);
    assert.equal(metrics.topStations[0].name, "PC Gaming 01");
    assert.deepEqual(metrics.peakHours[0], { hour: 18, bookings: 2 });
  });

  test("próximos 7 días con huecos a cero", () => {
    const rows = [booking("2026-12-31T10:00:00Z")];
    const metrics = computeAdminMetrics(rows, "2026-12-29");
    assert.equal(metrics.next7Days.length, 7);
    assert.equal(metrics.next7Days[0].bookings, 0);
    assert.equal(metrics.next7Days[2].date, "2026-12-31");
    assert.equal(metrics.next7Days[2].bookings, 1);
  });

  test("sin datos devuelve ceros", () => {
    const metrics = computeAdminMetrics([], "2026-12-29");
    assert.equal(metrics.today.bookings, 0);
    assert.equal(metrics.cancellationRate30d, 0);
    assert.deepEqual(metrics.byType, []);
  });
});
