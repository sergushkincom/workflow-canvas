import type { Metadata } from "next";

import { CanvasLoader } from "@/components/experiments/workflow-canvas/canvas-loader";

export const metadata: Metadata = {
  alternates: { canonical: "/experiments/workflow-canvas" },
};

export default function WorkflowCanvasPage() {
  return <CanvasLoader />;
}
