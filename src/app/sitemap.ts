import type { MetadataRoute } from "next";

const SITE_URL = "https://doom-arena.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/login`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/registro`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];
}
