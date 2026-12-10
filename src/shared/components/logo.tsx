import { siteConfig } from "@/shared/config/site";
import { cn } from "@/shared/lib/cn";

type LogoProps = {
  /** Mark size in px: 28 in the sidebar, 36 on the auth pages. */
  size?: number;
  withWordmark?: boolean;
  className?: string;
};

/** The Tumira mark: an up-right arrow ("money going out") on a primary rounded square. */
function LogoMark({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <rect width="24" height="24" rx="6" className="fill-primary" />
      <path
        d="M8 16 16 8M10 8h6v6"
        className="stroke-primary-foreground"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ size = 28, withWordmark = true, className }: LogoProps) {
  return (
    <span
      role="img"
      aria-label={siteConfig.name}
      className={cn("inline-flex items-center gap-2", className)}
    >
      <LogoMark size={size} />
      {withWordmark ? (
        <span
          aria-hidden="true"
          className={cn(
            "font-sans font-semibold tracking-tight text-foreground lowercase",
            size >= 36 ? "text-2xl" : "text-lg",
          )}
        >
          {siteConfig.name}
        </span>
      ) : null}
    </span>
  );
}
