import type { ReactNode } from "react";

export const inputClassName =
  "w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-white placeholder:text-zinc-500 outline-none transition focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-500/30";

export function AuthShell({
  title,
  description,
  error,
  children,
  footer,
}: {
  title: string;
  description: string;
  error?: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="text-center text-4xl font-black tracking-tight">
        {title}
      </h1>
      <p className="mt-3 text-center leading-7 text-zinc-400">{description}</p>

      {error ? (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        {children}
      </div>

      <p className="mt-6 text-center text-sm text-zinc-400">{footer}</p>
    </main>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-zinc-200">
        {label}
      </span>
      {children}
    </label>
  );
}
