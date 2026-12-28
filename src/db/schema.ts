import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  boolean,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

export const userRoleEnum = pgEnum("user_role", ["customer", "admin"]);
export const stationTypeEnum = pgEnum("station_type", [
  "pc",
  "console",
  "vr",
  "simulator",
]);
export const bookingStatusEnum = pgEnum("booking_status", [
  "confirmed",
  "cancelled",
  "completed",
  "no_show",
]);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type StationType = (typeof stationTypeEnum.enumValues)[number];
export type BookingStatus = (typeof bookingStatusEnum.enumValues)[number];

/**
 * Tablas de Auth.js (compatibles con @auth/drizzle-adapter), ampliadas con
 * rol y hash de contraseña para el proveedor Credentials.
 */
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    email: text("email").notNull(),
    emailVerified: timestamp("emailVerified", { mode: "date" }),
    image: text("image"),
    passwordHash: text("password_hash"),
    role: userRoleEnum("role").notNull().default("customer"),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const accounts = pgTable(
  "accounts",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerAccountId] }),
    index("accounts_user_id_idx").on(table.userId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    sessionToken: text("sessionToken").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const verificationTokens = pgTable(
  "verificationTokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

/** Estaciones reservables: cada puesto físico de la sala. Precios en céntimos. */
export const stations = pgTable(
  "stations",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    type: stationTypeEnum("type").notNull(),
    description: text("description").notNull().default(""),
    capacity: integer("capacity").notNull().default(1),
    pricePerHourCents: integer("price_per_hour_cents").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("stations_slug_unique").on(table.slug),
    index("stations_type_active_idx").on(table.type, table.isActive),
    check("stations_capacity_positive", sql`${table.capacity} > 0`),
    check(
      "stations_price_non_negative",
      sql`${table.pricePerHourCents} >= 0`,
    ),
  ],
);

export const bookings = pgTable(
  "bookings",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    stationId: text("station_id")
      .notNull()
      .references(() => stations.id, { onDelete: "restrict" }),
    startsAt: timestamp("starts_at", { mode: "date", withTimezone: true })
      .notNull(),
    endsAt: timestamp("ends_at", { mode: "date", withTimezone: true })
      .notNull(),
    status: bookingStatusEnum("status").notNull().default("confirmed"),
    totalPriceCents: integer("total_price_cents").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("bookings_user_starts_idx").on(table.userId, table.startsAt),
    index("bookings_station_time_idx").on(
      table.stationId,
      table.startsAt,
      table.endsAt,
    ),
    index("bookings_status_starts_idx").on(table.status, table.startsAt),
    check("bookings_time_order", sql`${table.endsAt} > ${table.startsAt}`),
    check(
      "bookings_price_non_negative",
      sql`${table.totalPriceCents} >= 0`,
    ),
  ],
);

/**
 * Bloqueos de disponibilidad (mantenimiento, eventos, cierre).
 * stationId nulo = bloqueo de toda la sala.
 */
export const blockedSlots = pgTable(
  "blocked_slots",
  {
    id: text("id").primaryKey(),
    stationId: text("station_id").references(() => stations.id, {
      onDelete: "cascade",
    }),
    startsAt: timestamp("starts_at", { mode: "date", withTimezone: true })
      .notNull(),
    endsAt: timestamp("ends_at", { mode: "date", withTimezone: true })
      .notNull(),
    reason: text("reason").notNull().default(""),
    createdById: text("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("blocked_slots_station_time_idx").on(
      table.stationId,
      table.startsAt,
      table.endsAt,
    ),
    check("blocked_slots_time_order", sql`${table.endsAt} > ${table.startsAt}`),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(accounts),
  sessions: many(sessions),
  bookings: many(bookings),
  createdBlockedSlots: many(blockedSlots),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const stationsRelations = relations(stations, ({ many }) => ({
  bookings: many(bookings),
  blockedSlots: many(blockedSlots),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  station: one(stations, {
    fields: [bookings.stationId],
    references: [stations.id],
  }),
}));

export const blockedSlotsRelations = relations(blockedSlots, ({ one }) => ({
  station: one(stations, {
    fields: [blockedSlots.stationId],
    references: [stations.id],
  }),
  createdBy: one(users, {
    fields: [blockedSlots.createdById],
    references: [users.id],
  }),
}));
