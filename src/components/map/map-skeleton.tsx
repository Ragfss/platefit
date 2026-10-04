import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder with the map's shape while Leaflet and the first tiles load. */
export function MapSkeleton({ overlay = false }: { overlay?: boolean }) {
  return (
    <div
      className={overlay ? "absolute inset-0 z-[500] bg-muted" : "absolute inset-0 bg-muted"}
      role="status"
      aria-label="Loading map"
    >
      <div
        className="absolute inset-0 animate-pulse opacity-60 motion-reduce:animate-none"
        style={{
          backgroundImage:
            "linear-gradient(90deg, transparent 49%, var(--border) 49%, var(--border) 51%, transparent 51%), linear-gradient(0deg, transparent 49%, var(--border) 49%, var(--border) 51%, transparent 51%)",
          backgroundSize: "96px 96px",
        }}
      />
      {!overlay && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-3xl bg-card p-4 shadow-[var(--shadow-card)]">
          <Skeleton className="mx-auto h-1.5 w-10 rounded-full" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      )}
    </div>
  );
}
