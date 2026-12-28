"use server";

import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { getDb, hasDatabaseUrl } from "@/db";
import { blockedSlots, bookings, stations } from "@/db/schema";
import {
  addDays,
  CLOSE_HOUR,
  isValidDateString,
  madridHourToUtc,
  MAX_ADVANCE_DAYS,
  MAX_DURATION_HOURS,
  OPEN_HOUR,
  todayInMadrid,
} from "@/lib/booking";

function textValue(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function reservarErrorUrl(
  code: string,
  stationId: string,
  date: string,
  duration: string,
): string {
  const params = new URLSearchParams({ error: code });
  if (stationId) params.set("station", stationId);
  if (date) params.set("date", date);
  if (duration) params.set("duration", duration);
  return `/reservar?${params.toString()}`;
}

/** ¿Hay una reserva confirmada o un bloqueo que se solape en esa estación? */
async function hasOverlap(
  stationId: string,
  startsAt: Date,
  endsAt: Date,
): Promise<boolean> {
  const db = getDb();

  const [booking] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.stationId, stationId),
        eq(bookings.status, "confirmed"),
        lt(bookings.startsAt, endsAt),
        gt(bookings.endsAt, startsAt),
      ),
    )
    .limit(1);
  if (booking) return true;

  const [blocked] = await db
    .select({ id: blockedSlots.id })
    .from(blockedSlots)
    .where(
      and(
        or(
          eq(blockedSlots.stationId, stationId),
          isNull(blockedSlots.stationId),
        ),
        lt(blockedSlots.startsAt, endsAt),
        gt(blockedSlots.endsAt, startsAt),
      ),
    )
    .limit(1);
  return Boolean(blocked);
}

export async function createBookingAction(formData: FormData) {
  const stationId = textValue(formData, "stationId");
  const date = textValue(formData, "date");
  const durationRaw = textValue(formData, "duration");
  const startHour = Number(textValue(formData, "startHour"));
  const duration = Number(durationRaw);

  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/reservar");
  }
  if (!hasDatabaseUrl()) {
    redirect(reservarErrorUrl("config", stationId, date, durationRaw));
  }

  const today = todayInMadrid();
  const validSlot =
    isValidDateString(date) &&
    date >= today &&
    date <= addDays(today, MAX_ADVANCE_DAYS) &&
    Number.isInteger(startHour) &&
    startHour >= OPEN_HOUR &&
    startHour < CLOSE_HOUR &&
    Number.isInteger(duration) &&
    duration >= 1 &&
    duration <= MAX_DURATION_HOURS &&
    startHour + duration <= CLOSE_HOUR;

  if (!stationId || !validSlot) {
    redirect(reservarErrorUrl("invalid", stationId, date, durationRaw));
  }

  const startsAt = madridHourToUtc(date, startHour);
  const endsAt = madridHourToUtc(date, startHour + duration);

  if (startsAt <= new Date()) {
    redirect(reservarErrorUrl("past", stationId, date, durationRaw));
  }

  const db = getDb();
  const [station] = await db
    .select()
    .from(stations)
    .where(and(eq(stations.id, stationId), eq(stations.isActive, true)))
    .limit(1);

  if (!station) {
    redirect(reservarErrorUrl("station", "", date, durationRaw));
  }

  if (await hasOverlap(station.id, startsAt, endsAt)) {
    redirect(reservarErrorUrl("overlap", stationId, date, durationRaw));
  }

  await db.insert(bookings).values({
    id: crypto.randomUUID(),
    userId: session.user.id,
    stationId: station.id,
    startsAt,
    endsAt,
    status: "confirmed",
    totalPriceCents: station.pricePerHourCents * duration,
  });

  revalidatePath("/reservar");
  revalidatePath("/mis-reservas");
  revalidatePath("/admin");
  redirect("/mis-reservas?ok=created");
}

export async function cancelBookingAction(formData: FormData) {
  const bookingId = textValue(formData, "bookingId");
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/mis-reservas");
  }
  if (!bookingId || !hasDatabaseUrl()) {
    redirect("/mis-reservas?error=cancel");
  }

  const db = getDb();
  const [booking] = await db
    .select()
    .from(bookings)
    .where(
      and(eq(bookings.id, bookingId), eq(bookings.userId, session.user.id)),
    )
    .limit(1);

  if (
    !booking ||
    booking.status !== "confirmed" ||
    booking.startsAt <= new Date()
  ) {
    redirect("/mis-reservas?error=cancel");
  }

  await db
    .update(bookings)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(eq(bookings.id, booking.id));

  revalidatePath("/reservar");
  revalidatePath("/mis-reservas");
  revalidatePath("/admin");
  redirect("/mis-reservas?ok=cancelled");
}

async function requireAdmin() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/admin");
  }
  if (session.user.role !== "admin") {
    redirect("/mis-reservas");
  }
  return session;
}

export async function adminCancelBookingAction(formData: FormData) {
  await requireAdmin();
  const bookingId = textValue(formData, "bookingId");
  if (!bookingId || !hasDatabaseUrl()) {
    redirect("/admin?error=cancel");
  }

  const db = getDb();
  const [booking] = await db
    .select({ id: bookings.id, status: bookings.status })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking || booking.status !== "confirmed") {
    redirect("/admin?error=cancel");
  }

  await db
    .update(bookings)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(eq(bookings.id, booking.id));

  revalidatePath("/reservar");
  revalidatePath("/mis-reservas");
  revalidatePath("/admin");
  redirect("/admin?ok=cancelled");
}

export async function createBlockedSlotAction(formData: FormData) {
  const session = await requireAdmin();
  const stationId = textValue(formData, "stationId");
  const date = textValue(formData, "date");
  const startHour = Number(textValue(formData, "startHour"));
  const endHour = Number(textValue(formData, "endHour"));
  const reason = textValue(formData, "reason").slice(0, 200);

  const valid =
    isValidDateString(date) &&
    Number.isInteger(startHour) &&
    Number.isInteger(endHour) &&
    startHour >= OPEN_HOUR &&
    endHour <= CLOSE_HOUR &&
    endHour > startHour;

  if (!valid || !hasDatabaseUrl()) {
    redirect("/admin?error=block");
  }

  const db = getDb();
  let resolvedStationId: string | null = null;
  if (stationId) {
    const [station] = await db
      .select({ id: stations.id })
      .from(stations)
      .where(eq(stations.id, stationId))
      .limit(1);
    if (!station) {
      redirect("/admin?error=block");
    }
    resolvedStationId = station.id;
  }

  await db.insert(blockedSlots).values({
    id: crypto.randomUUID(),
    stationId: resolvedStationId,
    startsAt: madridHourToUtc(date, startHour),
    endsAt: madridHourToUtc(date, endHour),
    reason,
    createdById: session.user.id,
  });

  revalidatePath("/reservar");
  revalidatePath("/admin");
  redirect("/admin?ok=blocked");
}

export async function deleteBlockedSlotAction(formData: FormData) {
  await requireAdmin();
  const blockedSlotId = textValue(formData, "blockedSlotId");
  if (!blockedSlotId || !hasDatabaseUrl()) {
    redirect("/admin?error=unblock");
  }

  await getDb()
    .delete(blockedSlots)
    .where(eq(blockedSlots.id, blockedSlotId));

  revalidatePath("/reservar");
  revalidatePath("/admin");
  redirect("/admin?ok=unblocked");
}
