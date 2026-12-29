# Doom Arena

SaaS de reservas para una sala gaming / VR construido con Next.js, TypeScript, Neon y Auth.js.

Doom Arena permite reservar puestos de PC gaming, consolas, sesiones de realidad virtual y simuladores, con cuentas de cliente y administrador, disponibilidad sin solapes, cancelaciones y panel de gestión.

## Estado

Desplegado en https://doom-arena.vercel.app con landing pública, login con cuentas demo, sistema de reservas y panel de administración.

Funcionalidad:

- `/reservar`: disponibilidad real por estación, fecha y duración (1–4 h), horario 10:00–23:00 (Europe/Madrid), precio calculado, notas opcionales para la sala y prevención de solapes con reservas confirmadas y bloqueos.
- `/mis-reservas`: confirmación con detalle tras reservar, reservas próximas e historial con notas, y cancelación de reservas futuras.
- `/admin`: métricas (reservas e ingresos de hoy/semana/mes, ocupación por zona y estación, horas punta, cancelaciones y gráfico de próximos 7 días), buscador y filtros de reservas por estado y fecha, cancelación, gestión completa de estaciones (crear, editar, activar/desactivar) y bloqueos por estación o de toda la sala. Solo rol admin.
- Sin pago online por ahora: el precio se calcula y se paga en la sala.

Calidad:

- Tests unitarios con `node:test` para zona horaria, fechas, precio, solapes y validación de reservas (`npm test`, sin dependencias nuevas).
- Constraint de exclusión anti-solapes lista para aplicar en Neon en `docs/anti-overlap-constraint.sql` (paso manual, aún no ejecutada); la server action ya traduce su error a «hueco ocupado».
- SEO: metadatos Open Graph/Twitter, `sitemap.xml` y `robots.txt`.
- Páginas 404 y de error en español con la estética de la sala.

Roadmap restante:

1. Aplicar la constraint anti-solapes en Neon y generar `package-lock.json` con el primer `npm install`.
2. Pago online (Stripe) y correos de confirmación/recordatorio.
3. CI en GitHub Actions (typecheck + tests + build) cuando la integración tenga permiso para workflows.
4. Tests de integración de server actions y e2e del flujo de reserva.
5. Panel admin: exportar reservas.

## Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- Neon PostgreSQL
- Drizzle ORM
- Auth.js (Credentials, sesión JWT, contraseñas con bcrypt)

## Modelo de datos

- `users`, `accounts`, `sessions`, `verificationTokens`: tablas de Auth.js, con `role` (`customer` / `admin`) y `password_hash` en `users`.
- `stations`: puestos reservables (PC, consolas, VR, simuladores). Precios en céntimos (`price_per_hour_cents`).
- `bookings`: reservas con estado, horario y precio total en céntimos.
- `blocked_slots`: bloqueos de disponibilidad; sin estación = toda la sala.

## Desarrollo local

Requisitos: Node.js 22.6 o superior (los tests usan `node:test` con tipos de TypeScript) y npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre http://localhost:3000 en el navegador. La landing funciona sin base de datos; el login necesita las variables siguientes.

### Variables de entorno

En `.env.local` (nunca subas este archivo al repo):

```bash
# Consola de Neon > tu proyecto > Connect: copia la cadena de conexión.
DATABASE_URL=postgresql://...
# Genera un secreto con: npx auth secret  (o: openssl rand -base64 32)
AUTH_SECRET=...
```

### Base de datos: migraciones y seed

Con `DATABASE_URL` configurada:

```bash
npm run db:generate   # genera la migración SQL desde src/db/schema.ts
npm run db:migrate    # aplica las migraciones a Neon
npm run db:seed       # estaciones + cuentas demo (idempotente)
npm run db:studio     # explorador visual de Drizzle (opcional)
```

El seed se puede ejecutar varias veces sin duplicar datos: actualiza estaciones por `slug` y cuentas demo por correo.

### Cuentas demo

Tras ejecutar el seed:

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Cliente | `cliente@doomarena.demo` | `Cliente123!` |
| Admin | `admin@doomarena.demo` | `Admin123!` |

Son cuentas públicas para enseñar la demo del portfolio. No las reutilices en un entorno real: cambia las contraseñas o borra las cuentas antes de cualquier uso serio.

Rutas con sesión: `/reservar` y `/mis-reservas` (cualquier cuenta) y `/admin` (solo rol admin). Registro en `/registro`, acceso en `/login`.

## Comprobaciones

```bash
npm test
npm run typecheck
npm run build
```
