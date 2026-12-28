"use server";

import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { getDb, hasDatabaseUrl } from "@/db";
import {
  blockedSlots,
  bookings,
  stations,
  type StationType,
} from "@/db/schema";
import {
  calculatePriceCents,
  CLOSE_HOUR,
  isExclusionViolation,
  isValidDateString,
  madridHourToUtc,
  OPEN_HOUR,
  todayInMadrid,
  validateBookingSlot,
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
  const notes = textValue(formData, "notes").slice(0, 300);

  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/reservar");
  }
  if (!hasDatabaseUrl()) {
    redirect(reservarErrorUrl("config", stationId, date, durationRaw));
  }

  const slotError = validateBookingSlot({
    date,
    startHour,
    durationHours: duration,
    today: todayInMadrid(),
  });

  if (!stationId || slotError) {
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

  const bookingId = crypto.randomUUID();
  try {
    await db.insert(bookings).values({
      id: bookingId,
      userId: session.user.id,
      stationId: station.id,
      startsAt,
      endsAt,
      status: "confirmed",
      totalPriceCents: calculatePriceCents(station.pricePerHourCents, duration),
      notes: notes || null,
    });
  } catch (error) {
    // Si la constraint de exclusión de PostgreSQL está activa y otra
    // reserva ganó la carrera en el mismo instante, es un solape.
    if (isExclusionViolation(error)) {
      redirect(reservarErrorUrl("overlap", stationId, date, durationRaw));
    }
    throw error;
  }

  revalidatePath("/reservar");
  revalidatePath("/mis-reservas");
  revalidatePath("/admin");
  redirect(`/mis-reservas?ok=created&booking=${bookingId}`);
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

const stationTypes: StationType[] = ["pc", "console", "vr", "simulator"];

function parseStationForm(formData: FormData) {
  const name = textValue(formData, "name").slice(0, 80);
  const typeRaw = textValue(formData, "type");
  const type = stationTypes.find((value) => value === typeRaw);
  const description = textValue(formData, "description").slice(0, 300);
  const capacity = Number(textValue(formData, "capacity"));
  const priceEuros = Number(textValue(formData, "price").replace(",", "."));
  const pricePerHourCents = Math.round(priceEuros * 100);
  const isActive = textValue(formData, "isActive") === "on";

  const valid =
    name.length >= 2 &&
    type !== undefined &&
    Number.isInteger(capacity) &&
    capacity >= 1 &&
    capacity <= 50 &&
    Number.isFinite(priceEuros) &&
    pricePerHourCents >= 0 &&
    pricePerHourCents <= 100_000;

  return valid && type
    ? { name, type, description, capacity, pricePerHourCents, isActive }
    : null;
}

function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "estacion";
}

export async function createStationAction(formData: FormData) {
  await requireAdmin();
  const data = parseStationForm(formData);
  if (!data || !hasDatabaseUrl()) {
    redirect("/admin?error=station");
  }

  const db = getDb();
  const existing = await db.select({ slug: stations.slug }).from(stations);
  const taken = new Set(existing.map((row) => row.slug));
  const baseSlug = slugify(data.name);
  let slug = baseSlug;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  await db.insert(stations).values({
    id: crypto.randomUUID(),
    slug,
    ...data,
  });

  revalidatePath("/reservar");
  revalidatePath("/admin");
  redirect("/admin?ok=station-created");
}

export async function updateStationAction(formData: FormData) {
  await requireAdmin();
  const stationId = textValue(formData, "stationId");
  const data = parseStationForm(formData);
  if (!stationId || !data || !hasDatabaseUrl()) {
    redirect("/admin?error=station");
  }

  await getDb()
    .update(stations)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(stations.id, stationId));

  revalidatePath("/reservar");
  revalidatePath("/admin");
  redirect("/admin?ok=station-updated");
}

export async function toggleStationAction(formData: FormData) {
  await requireAdmin();
  const stationId = textValue(formData, "stationId");
  if (!stationId || !hasDatabaseUrl()) {
    redirect("/admin?error=station");
  }

  const db = getDb();
  const [station] = await db
    .select({ isActive: stations.isActive })
    .from(stations)
    .where(eq(stations.id, stationId))
    .limit(1);
  if (!station) {
    redirect("/admin?error=station");
  }

  await db
    .update(stations)
    .set({ isActive: !station.isActive, updatedAt: new Date() })
    .where(eq(stations.id, stationId));

  revalidatePath("/reservar");
  revalidatePath("/admin");
  redirect("/admin?ok=station-toggled");
}
