import { Suspense } from "react";
import { BibleReadingWorkspace } from "@/features/bible/components/bible-reading-workspace";

export default function BiblePage() {
  return (
    <Suspense fallback={null}>
      <BibleReadingWorkspace />
    </Suspense>
  );
}
