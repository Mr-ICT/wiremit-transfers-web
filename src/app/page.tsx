import { Send } from "lucide-react";

import { Logo } from "@/shared/components/logo";
import { siteConfig } from "@/shared/config/site";
import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

// Theme preview until the real pages land; status colours from the UI design.
const statuses = [
  { label: "Pending", dot: "bg-warning" },
  { label: "Paid", dot: "bg-success" },
  { label: "Failed", dot: "bg-danger" },
  { label: "Cancelled", dot: "bg-muted-foreground" },
] as const;

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-4 md:p-6">
      <Logo size={36} />
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">{siteConfig.name}</h1>
        <p className="text-muted-foreground">{siteConfig.tagline}</p>
      </div>
      <Card className="border ring-0">
        <CardHeader>
          <CardTitle className="text-base font-medium">Balance</CardTitle>
          <CardDescription>Theme preview</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-3xl font-semibold tabular-nums">
            <span className="text-muted-foreground">USD</span> 2,500.00
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Transfer statuses">
            {statuses.map((status) => (
              <li key={status.label}>
                <Badge variant="outline">
                  <span aria-hidden="true" className={cn("size-1.5 rounded-full", status.dot)} />
                  {status.label}
                </Badge>
              </li>
            ))}
          </ul>
          <Button className="h-9 self-start">
            <Send aria-hidden="true" />
            Send money
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
