-- Doom Arena: constraint de exclusión anti-solapes para PostgreSQL/Neon.
--
-- La app ya comprueba solapes en el servidor antes de insertar, pero dos
-- reservas simultáneas en el mismo instante podrían pasar ambas la
-- comprobación. Esta constraint hace que la propia base de datos rechace
-- la segunda, y la server action traduce ese error (23P01) al mensaje
-- de «hueco ocupado».
--
-- Cómo aplicarla: pega este archivo entero en el SQL Editor de Neon
-- (rama production, base neondb) y ejecútalo una vez. Es idempotente.
-- No se ha ejecutado todavía: queda como paso manual consciente.

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  ALTER TABLE bookings
    ADD CONSTRAINT bookings_no_overlap
    EXCLUDE USING gist (
      station_id WITH =,
      tstzrange(starts_at, ends_at) WITH &&
    )
    WHERE (status = 'confirmed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

COMMIT;

-- Comprobación: debería devolver una fila con la constraint.
SELECT conname, pg_get_constraintdef(oid) AS definicion
FROM pg_constraint
WHERE conname = 'bookings_no_overlap';
