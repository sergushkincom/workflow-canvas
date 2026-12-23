import type { Metadata } from "next";

import { CanvasLoader } from "@/components/experiments/workflow-canvas/canvas-loader";

// The same screen as /experiments/workflow-canvas, which stays the address to link to.
export const metadata: Metadata = {
  alternates: { canonical: "/experiments/workflow-canvas" },
};

export default function Home() {
  return <CanvasLoader />;
}
