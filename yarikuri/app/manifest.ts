import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "やりくり",
    short_name: "やりくり",
    start_url: "/",
    display: "standalone",
    background_color: "#eef3f7",
    theme_color: "#eef3f7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
