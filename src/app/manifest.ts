import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Identity Shifter",
    short_name: "Identity",
    description: "Do less. Record it. Learn from it.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0F0F10",
    theme_color: "#0F0F10",
    // Held on the app's icon: on Android and in a desktop install. An iPhone has no such menu for web apps.
    shortcuts: [
      { name: "Write the day", url: "/dashboard/daily" },
      { name: "Days", url: "/dashboard/days" },
      { name: "Statistics", url: "/dashboard/statistics" },
    ],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
