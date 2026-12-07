import { Skeleton } from "@/components/admin/ui";

// While a page is read: its top bar and a few cards in outline.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="flex min-h-[4.75rem] items-center gap-4 border-b border-world-text/8 px-4 md:px-8">
        <div className="flex-1">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="mt-2 h-3.5 w-72 max-w-full" />
        </div>
        <Skeleton className="hidden h-10 w-32 rounded-full sm:block" />
        <Skeleton className="size-10 rounded-full" />
      </div>
      <div className="grid gap-4 px-4 py-6 sm:grid-cols-2 md:px-8 md:py-8 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-[14px]" />
        ))}
        <Skeleton className="h-72 rounded-[14px] sm:col-span-2 xl:col-span-3" />
        <Skeleton className="h-72 rounded-[14px] sm:col-span-2 xl:col-span-1" />
      </div>
    </div>
  );
}
