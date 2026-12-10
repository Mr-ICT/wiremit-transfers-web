import { ArrowLeftRight, Percent, ShieldCheck } from "lucide-react";

import { Logo } from "@/shared/components/logo";
import { siteConfig } from "@/shared/config/site";
import { Toaster } from "@/shared/ui/sonner";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex min-h-dvh">
        {/* Left — form side */}
        <div className="flex flex-1 flex-col px-4 py-8 md:px-8">
          <div className="mb-8">
            <Logo size={36} />
          </div>
          <div className="mx-auto w-full max-w-sm flex-1 flex flex-col justify-center">
            {children}
          </div>
        </div>

        {/* Right — brand panel (hidden on mobile) */}
        <div className="hidden lg:flex lg:w-[420px] flex-col items-start justify-center gap-8 border-l border-border bg-card px-10">
          <Logo size={36} withWordmark={false} />
          <p className="text-2xl font-semibold text-foreground">
            {siteConfig.tagline}
          </p>
          <ul className="space-y-4 text-sm text-muted-foreground">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[--info]" />
              Your session token never reaches the browser
            </li>
            <li className="flex items-start gap-3">
              <Percent className="mt-0.5 size-4 shrink-0 text-[--info]" />
              3% fee, minimum USD 2.00, shown before you send
            </li>
            <li className="flex items-start gap-3">
              <ArrowLeftRight className="mt-0.5 size-4 shrink-0 text-[--info]" />
              Every registered customer is ready to receive
            </li>
          </ul>
        </div>
      </div>
      <Toaster position="bottom-right" />
    </>
  );
}
