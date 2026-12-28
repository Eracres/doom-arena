import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { AuthShell, Field, inputClassName } from "@/components/auth-form";
import { registerAction } from "@/lib/auth-actions";

const ERROR_MESSAGES: Record<string, string> = {
  name: "Escribe tu nombre (entre 2 y 80 caracteres).",
  email: "Escribe un correo electrónico válido.",
  password: "La contraseña debe tener al menos 8 caracteres.",
  confirm: "Las contraseñas no coinciden.",
  exists: "Ya existe una cuenta con ese correo. Prueba a entrar.",
  config:
    "El registro aún no está configurado: falta conectar la base de datos (DATABASE_URL).",
};

export default async function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (session?.user) redirect("/mis-reservas");

  const { error } = await searchParams;

  return (
    <AuthShell
      title="Crea tu cuenta"
      description="Regístrate para reservar tu próxima sesión en Doom Arena."
      error={error ? ERROR_MESSAGES[error] : undefined}
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link
            href="/login"
            className="font-bold text-fuchsia-300 hover:text-fuchsia-200"
          >
            Entra
          </Link>
        </>
      }
    >
      <form action={registerAction} className="space-y-5">
        <Field label="Nombre">
          <input
            type="text"
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            placeholder="Tu nombre"
            className={inputClassName}
          />
        </Field>
        <Field label="Correo electrónico">
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="tu@correo.com"
            className={inputClassName}
          />
        </Field>
        <Field label="Contraseña">
          <input
            type="password"
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            className={inputClassName}
          />
        </Field>
        <Field label="Repite la contraseña">
          <input
            type="password"
            name="confirmPassword"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="La misma contraseña"
            className={inputClassName}
          />
        </Field>
        <button
          type="submit"
          className="w-full rounded-full bg-fuchsia-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500"
        >
          Crear cuenta
        </button>
      </form>
    </AuthShell>
  );
}
