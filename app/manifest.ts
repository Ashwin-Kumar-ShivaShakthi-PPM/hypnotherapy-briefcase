import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Hypnotherapy Briefcase",
    short_name: "Briefcase",
    description:
      "The practice operating system for solo hypnotherapists.",
    start_url: "/handoff",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f1",
    theme_color: "#2c1a3e",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
