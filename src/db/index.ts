import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let cached: Database | null = null;

/**
 * Cliente Neon/Drizzle perezoso: no se crea hasta que algo lo necesita,
 * así la landing y el build funcionan sin DATABASE_URL configurada.
 * Solo debe llamarse desde código de servidor.
 */
export function getDb(): Database {
  if (cached) return cached;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Falta DATABASE_URL. Copia .env.example a .env.local y pega la cadena de conexión de Neon.",
    );
  }

  cached = drizzle(neon(url), { schema });
  return cached;
}

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
