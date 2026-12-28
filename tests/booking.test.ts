import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  addDays,
  calculatePriceCents,
  formatPrice,
  isExclusionViolation,
  isValidDateString,
  madridHourToUtc,
  overlaps,
  todayInMadrid,
  validateBookingSlot,
} from "../src/lib/booking.ts";

describe("zona horaria Europe/Madrid", () => {
  test("10:00 en invierno es 09:00 UTC", () => {
    assert.equal(
      madridHourToUtc("2026-01-15", 10).toISOString(),
      "2026-01-15T09:00:00.000Z",
    );
  });

  test("10:00 en verano es 08:00 UTC", () => {
    assert.equal(
      madridHourToUtc("2026-07-15", 10).toISOString(),
      "2026-07-15T08:00:00.000Z",
    );
  });

  test("todayInMadrid usa la fecha de Madrid, no la UTC", () => {
    // 23:30 UTC en invierno ya es el día siguiente en Madrid (UTC+1).
    assert.equal(todayInMadrid(new Date("2026-01-15T23:30:00Z")), "2026-01-16");
    assert.equal(todayInMadrid(new Date("2026-01-15T10:00:00Z")), "2026-01-15");
  });
});

describe("fechas", () => {
  test("isValidDateString acepta fechas reales y rechaza imposibles", () => {
    assert.equal(isValidDateString("2026-02-28"), true);
    assert.equal(isValidDateString("2026-02-30"), false);
    assert.equal(isValidDateString("15/01/2026"), false);
    assert.equal(isValidDateString(""), false);
  });

  test("addDays cruza meses y años", () => {
    assert.equal(addDays("2026-01-30", 3), "2026-02-02");
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  });
});

describe("precio", () => {
  test("calculatePriceCents multiplica precio por hora y duración", () => {
    assert.equal(calculatePriceCents(600, 1), 600);
    assert.equal(calculatePriceCents(1400, 3), 4200);
    assert.equal(calculatePriceCents(0, 2), 0);
  });

  test("formatPrice formatea en euros es-ES", () => {
    assert.match(formatPrice(600), /6,00\s*€/);
    assert.match(formatPrice(4200), /42,00\s*€/);
  });
});

describe("solapes", () => {
  const at = (hour: number) => new Date(Date.UTC(2026, 0, 15, hour));

  test("detecta solapes y respeta huecos contiguos", () => {
    assert.equal(overlaps(at(10), at(12), at(11), at(13)), true);
    assert.equal(overlaps(at(10), at(12), at(12), at(13)), false);
    assert.equal(overlaps(at(10), at(11), at(12), at(13)), false);
  });
});

describe("validateBookingSlot", () => {
  const today = "2026-01-15";
  const base = { date: "2026-01-20", startHour: 18, durationHours: 2, today };

  test("acepta un hueco válido", () => {
    assert.equal(validateBookingSlot(base), null);
    assert.equal(
      validateBookingSlot({ ...base, startHour: 22, durationHours: 1 }),
      null,
    );
  });

  test("rechaza fechas inválidas o fuera de rango", () => {
    assert.equal(
      validateBookingSlot({ ...base, date: "2026-02-30" }),
      "invalid-date",
    );
    assert.equal(
      validateBookingSlot({ ...base, date: "2026-01-14" }),
      "out-of-range",
    );
    assert.equal(
      validateBookingSlot({ ...base, date: addDays(today, 31) }),
      "out-of-range",
    );
  });

  test("rechaza horas fuera del horario de la sala", () => {
    assert.equal(validateBookingSlot({ ...base, startHour: 9 }), "invalid-hour");
    assert.equal(validateBookingSlot({ ...base, startHour: 23 }), "invalid-hour");
    assert.equal(
      validateBookingSlot({ ...base, startHour: 18.5 }),
      "invalid-hour",
    );
  });

  test("rechaza duraciones inválidas o que pasan del cierre", () => {
    assert.equal(
      validateBookingSlot({ ...base, durationHours: 0 }),
      "invalid-duration",
    );
    assert.equal(
      validateBookingSlot({ ...base, durationHours: 5 }),
      "invalid-duration",
    );
    assert.equal(
      validateBookingSlot({ ...base, startHour: 21, durationHours: 3 }),
      "invalid-duration",
    );
  });
});

describe("isExclusionViolation", () => {
  test("detecta el código 23P01 directo y anidado", () => {
    assert.equal(isExclusionViolation({ code: "23P01" }), true);
    assert.equal(
      isExclusionViolation({ cause: { code: "23P01" } }),
      true,
    );
    assert.equal(
      isExclusionViolation(
        new Error('violates exclusion constraint "bookings_no_overlap"'),
      ),
      true,
    );
  });

  test("ignora otros errores", () => {
    assert.equal(isExclusionViolation({ code: "23505" }), false);
    assert.equal(isExclusionViolation(new Error("boom")), false);
    assert.equal(isExclusionViolation(null), false);
    assert.equal(isExclusionViolation("23P01"), false);
  });
});
