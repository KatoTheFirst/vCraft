import type { NextConfig } from "next";

const config: NextConfig = {
  // 320 and 640 are the sizes /media serves (see components/photo.tsx).
  images: { imageSizes: [64, 128, 320] },
  // Netlify sets NETLIFY while building: keep the public demo out of search.
  async headers() {
    if (process.env.NETLIFY !== "true") return [];
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default config;
