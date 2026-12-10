import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/features/auth";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Log in to Tumira</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your credentials to access your wallet.
        </p>
      </div>

      <LoginForm />

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="text-primary hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
