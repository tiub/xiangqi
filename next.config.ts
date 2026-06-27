import type { NextConfig } from "next";

// 个人开发用的"非 localhost 来源"白名单，从环境变量读。
// 不设置 = 不放行任何额外 origin（保持 Next.js 16 的默认安全行为）。
// 需要从局域网 IP 访问时，在 .env 里设置：
//   ALLOWED_DEV_ORIGINS=192.168.31.245
//   ALLOWED_DEV_ORIGINS=192.168.31.245,192.168.31.100,*.local
//
// 解决两个症状（同根因）：
//   - GET /__nextjs_font/... → 403
//   - ws://.../_next/webpack-hmr → connection failed
// 仅 dev 模式生效。详细见
// node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/allowedDevOrigins.md
const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins,
};

export default nextConfig;
