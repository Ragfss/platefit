import { MapSkeleton } from "@/components/map/map-skeleton";

export default function Loading() {
  return (
    <div className="relative flex min-h-[calc(100dvh-8.5rem)] flex-1 flex-col sm:min-h-0">
      <MapSkeleton />
    </div>
  );
}
