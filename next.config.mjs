const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    "@cms-kit/core",
    "@cms-kit/navigation",
    "@cms-kit/site-content",
    "@cms-kit/page-builder",
    "@cms-kit/settings",
    "@cms-kit/recruitment",
    "@cms-kit/portfolio",
  ],
  serverExternalPackages: ["mysql2", "nodemailer"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers:
          process.env.NODE_ENV === "production"
            ? [
                ...securityHeaders,
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000",
                },
              ]
            : securityHeaders,
      },
    ];
  },
};

export default nextConfig;