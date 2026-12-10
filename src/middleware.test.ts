import { describe, expect, it } from "vitest";

function checkRoute(pathname: string, hasSession: boolean): string | null {
  const AUTH_ROUTES = new Set(["/login", "/register"]);

  if (pathname === "/") {
    return hasSession ? "/dashboard" : "/login";
  }
  if (!hasSession && !AUTH_ROUTES.has(pathname)) {
    return "/login";
  }
  if (hasSession && AUTH_ROUTES.has(pathname)) {
    return "/dashboard";
  }
  return null;
}

describe("middleware routing logic", () => {
  it("redirects / to /login when logged out", () => {
    expect(checkRoute("/", false)).toBe("/login");
  });

  it("redirects / to /dashboard when logged in", () => {
    expect(checkRoute("/", true)).toBe("/dashboard");
  });

  it("allows /login when logged out", () => {
    expect(checkRoute("/login", false)).toBeNull();
  });

  it("redirects /login to /dashboard when logged in", () => {
    expect(checkRoute("/login", true)).toBe("/dashboard");
  });

  it("allows /register when logged out", () => {
    expect(checkRoute("/register", false)).toBeNull();
  });

  it("redirects /register to /dashboard when logged in", () => {
    expect(checkRoute("/register", true)).toBe("/dashboard");
  });

  it("redirects /dashboard to /login when logged out", () => {
    expect(checkRoute("/dashboard", false)).toBe("/login");
  });

  it("allows /dashboard when logged in", () => {
    expect(checkRoute("/dashboard", true)).toBeNull();
  });

  it("redirects /transfers to /login when logged out", () => {
    expect(checkRoute("/transfers", false)).toBe("/login");
  });
});
