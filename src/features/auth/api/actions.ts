"use server";

import { redirect } from "next/navigation";

import { type ActionResult, actionError, actionOk } from "@/shared/api/action-result";
import { isUnauthenticated } from "@/shared/api/errors";
import { apiPost } from "@/shared/api/http-client";
import { clearSession, getSession, setSession } from "@/shared/session";
import type { Customer, Token } from "@/shared/types/api";

export async function loginAction(
  values: { email: string; password: string },
): Promise<ActionResult<null>> {
  try {
    const { data } = await apiPost<Token>("/auth/login", {
      body: { email: values.email, password: values.password },
    });
    await setSession(data.accessToken, data.expiresIn);
    return actionOk(null, "Logged in.");
  } catch (error) {
    return actionError(error);
  }
}

export async function registerAction(
  values: { fullName: string; email: string; password: string },
): Promise<ActionResult<Customer>> {
  try {
    const { data: customer } = await apiPost<Customer>("/auth/register", {
      body: { fullName: values.fullName, email: values.email, password: values.password },
    });
    const { data: token } = await apiPost<Token>("/auth/login", {
      body: { email: values.email, password: values.password },
    });
    await setSession(token.accessToken, token.expiresIn);
    return actionOk(customer, "Account created. Your wallet has USD 2,500.00.");
  } catch (error) {
    return actionError(error);
  }
}

export async function logoutAction(): Promise<void> {
  const token = await getSession();
  if (token) {
    try {
      await apiPost("/auth/logout", { token });
    } catch (error) {
      if (!isUnauthenticated(error)) throw error;
    }
  }
  await clearSession();
  redirect("/login");
}
