/**
 * Seed idempotente de Doom Arena: estaciones y cuentas demo.
 *
 * Uso (tras migrar): npm run db:seed
 * Lee DATABASE_URL de .env.local gracias a `node --env-file=.env.local`.
 *
 * Las contraseñas demo son públicas a propósito para la demo del
 * portfolio. No reutilices estas cuentas en un entorno real: cambia
 * las contraseñas o borra las cuentas antes de cualquier uso serio.
 */
import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error(
    "Falta DATABASE_URL. Copia .env.example a .env.local y pega la cadena de conexión de Neon.",
  );
  process.exit(1);
}

const sql = neon(url);

const stations = [
  // slug, nombre, tipo, descripción, capacidad, precio/hora en céntimos
  ["pc-01", "PC Gaming 01", "pc", "Puesto de alto rendimiento con monitor de alta frecuencia.", 1, 600],
  ["pc-02", "PC Gaming 02", "pc", "Puesto de alto rendimiento con monitor de alta frecuencia.", 1, 600],
  ["pc-03", "PC Gaming 03", "pc", "Puesto de alto rendimiento con monitor de alta frecuencia.", 1, 600],
  ["pc-04", "PC Gaming 04", "pc", "Puesto de alto rendimiento con monitor de alta frecuencia.", 1, 600],
  ["consolas-01", "Zona consolas 01", "console", "Sofá, pantalla grande y los últimos lanzamientos.", 4, 800],
  ["consolas-02", "Zona consolas 02", "console", "Sofá, pantalla grande y los últimos lanzamientos.", 4, 800],
  ["vr-01", "VR 01", "vr", "Experiencia VR inmersiva con espacio seguro.", 1, 1400],
  ["vr-02", "VR 02", "vr", "Experiencia VR inmersiva con espacio seguro.", 1, 1400],
  ["simulador-01", "Simulador 01", "simulator", "Cabina de conducción con volante y pedales.", 1, 1200],
  ["simulador-02", "Simulador 02", "simulator", "Cabina de conducción con volante y pedales.", 1, 1200],
];

const demoUsers = [
  {
    name: "Cliente Demo",
    email: "cliente@doomarena.demo",
    password: "Cliente123!",
    role: "customer",
  },
  {
    name: "Admin Demo",
    email: "admin@doomarena.demo",
    password: "Admin123!",
    role: "admin",
  },
];

for (const [slug, name, type, description, capacity, price] of stations) {
  await sql`
    INSERT INTO stations (id, slug, name, type, description, capacity, price_per_hour_cents, is_active)
    VALUES (${randomUUID()}, ${slug}, ${name}, ${type}, ${description}, ${capacity}, ${price}, true)
    ON CONFLICT (slug) DO UPDATE SET
      name = EXCLUDED.name,
      type = EXCLUDED.type,
      description = EXCLUDED.description,
      capacity = EXCLUDED.capacity,
      price_per_hour_cents = EXCLUDED.price_per_hour_cents,
      is_active = true,
      updated_at = now()
  `;
}
console.log(`Estaciones listas: ${stations.length}`);

for (const user of demoUsers) {
  const passwordHash = await bcrypt.hash(user.password, 12);
  await sql`
    INSERT INTO users (id, name, email, password_hash, role)
    VALUES (${randomUUID()}, ${user.name}, ${user.email}, ${passwordHash}, ${user.role})
    ON CONFLICT (email) DO UPDATE SET
      name = EXCLUDED.name,
      password_hash = EXCLUDED.password_hash,
      role = EXCLUDED.role,
      updated_at = now()
  `;
  console.log(`Cuenta demo lista: ${user.email} (${user.role})`);
}

console.log("Seed completado.");
