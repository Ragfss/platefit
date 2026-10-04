import { redirect } from "next/navigation";

// Plate scanning lives in the Scan tab now; keep old links working.
export default async function PhotoPage({ params }: PageProps<"/orders/[id]/photo">) {
  const { id } = await params;
  redirect(`/scan?order=${id}`);
}
