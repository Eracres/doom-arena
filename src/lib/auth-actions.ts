"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { isValidEmail, normalizeEmail, signIn, signOut } from "@/auth";
import { getDb, hasDatabaseUrl } from "@/db";
import { users } from "@/db/schema";

const MIN_PASSWORD_LENGTH = 8;

/** Solo rutas internas, para evitar redirecciones abiertas tras el login. */
function safeCallbackUrl(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/mis-reservas";
  if (!value.startsWith("/") || value.startsWith("//")) {
    return "/mis-reservas";
  }
  return value;
}

function loginErrorUrl(code: string, callbackUrl: string): string {
  const params = new URLSearchParams({ error: code });
  if (callbackUrl !== "/mis-reservas") params.set("callbackUrl", callbackUrl);
  return `/login?${params.toString()}`;
}

export async function loginAction(formData: FormData) {
  const email = normalizeEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  const callbackUrl = safeCallbackUrl(formData.get("callbackUrl"));

  if (!isValidEmail(email) || !password) {
    redirect(loginErrorUrl("invalid", callbackUrl));
  }
  if (!hasDatabaseUrl()) {
    redirect(loginErrorUrl("config", callbackUrl));
  }

  try {
    await signIn("credentials", { email, password, redirectTo: callbackUrl });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(loginErrorUrl("credentials", callbackUrl));
    }
    throw error;
  }
}

export async function registerAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (name.length < 2 || name.length > 80) {
    redirect("/registro?error=name");
  }
  if (!isValidEmail(email)) {
    redirect("/registro?error=email");
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    redirect("/registro?error=password");
  }
  if (password !== confirmPassword) {
    redirect("/registro?error=confirm");
  }
  if (!hasDatabaseUrl()) {
    redirect("/registro?error=config");
  }

  const db = getDb();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    redirect("/registro?error=exists");
  }

  try {
    await db.insert(users).values({
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "customer",
    });
  } catch {
    // Carrera entre la comprobación y el insert: el índice único manda.
    redirect("/registro?error=exists");
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/mis-reservas",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=credentials");
    }
    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
