import type { NextConfig } from "next";

const config: NextConfig = {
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
