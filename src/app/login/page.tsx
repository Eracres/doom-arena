import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/auth";
import { AuthShell, Field, inputClassName } from "@/components/auth-form";
import { loginAction } from "@/lib/auth-actions";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Escribe un correo válido y tu contraseña.",
  credentials: "Correo o contraseña incorrectos. Inténtalo de nuevo.",
  config:
    "El acceso aún no está configurado: falta conectar la base de datos (DATABASE_URL).",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const session = await getSession();
  if (session?.user) redirect("/mis-reservas");

  const { error, callbackUrl } = await searchParams;

  return (
    <AuthShell
      title="Entra en Doom Arena"
      description="Accede con tu cuenta para gestionar tus reservas."
      error={error ? ERROR_MESSAGES[error] : undefined}
      footer={
        <>
          ¿Todavía no tienes cuenta?{" "}
          <Link
            href="/registro"
            className="font-bold text-fuchsia-300 hover:text-fuchsia-200"
          >
            Regístrate
          </Link>
        </>
      }
    >
      <form action={loginAction} className="space-y-5">
        <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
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
            autoComplete="current-password"
            placeholder="Tu contraseña"
            className={inputClassName}
          />
        </Field>
        <button
          type="submit"
          className="w-full rounded-full bg-fuchsia-600 px-6 py-3.5 font-bold text-white shadow-lg shadow-fuchsia-600/25 transition hover:bg-fuchsia-500"
        >
          Entrar
        </button>
      </form>

      <div className="mt-6 rounded-2xl border border-white/10 bg-zinc-950/60 p-4 text-sm leading-6 text-zinc-400">
        <p className="font-bold text-zinc-200">Cuentas demo</p>
        <p>
          Cliente: cliente@doomarena.demo · Cliente123!
          <br />
          Admin: admin@doomarena.demo · Admin123!
        </p>
      </div>
    </AuthShell>
  );
}
