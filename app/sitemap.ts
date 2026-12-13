import type { MetadataRoute } from "next";

const origin = "https://workflow-canvas.pages.dev";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${origin}/` },
    { url: `${origin}/experiments/workflow-canvas` },
  ];
}
