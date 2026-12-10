import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getEnv } from "@/shared/config/env";

const COOKIE_NAME = "wm_session";

export async function setSession(token: string, expiresIn: number): Promise<void> {
  const { SESSION_COOKIE_SECURE } = getEnv();
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: SESSION_COOKIE_SECURE,
    sameSite: "strict",
    path: "/",
    maxAge: expiresIn,
  });
}

export async function getSession(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(COOKIE_NAME)?.value ?? null;
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function requireSession(): Promise<string> {
  const token = await getSession();
  if (!token) redirect("/login");
  return token;
}
