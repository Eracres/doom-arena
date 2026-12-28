import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/mis-reservas", "/reservar", "/api/"],
    },
    sitemap: "https://doom-arena.vercel.app/sitemap.xml",
  };
}
