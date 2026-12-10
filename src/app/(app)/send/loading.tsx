import { Skeleton } from "@/shared/ui/skeleton";

export default function SendLoading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-7 w-32" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-9 w-24" />
        </div>
        <Skeleton className="h-48 rounded-lg" />
      </div>
    </div>
  );
}
