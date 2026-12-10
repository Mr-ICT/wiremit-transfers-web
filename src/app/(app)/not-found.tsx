import Link from "next/link";

import { Button } from "@/shared/ui/button";

export default function AppNotFound() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-sm text-muted-foreground">Page not found.</p>
      <Button asChild variant="outline" size="sm">
        <Link href="/dashboard" prefetch={false}>Go to dashboard</Link>
      </Button>
    </div>
  );
}
