import type { Metadata } from "next";
import { MapLoader } from "@/components/map/map-loader";

export const metadata: Metadata = { title: "Map · PlateFit" };

export default function MapPage() {
  return (
    <div className="relative flex min-h-[calc(100dvh-8.5rem)] flex-1 flex-col sm:min-h-0">
      <MapLoader />
    </div>
  );
}
