/**
 * 测试 / 本地开发：跳过登录与中间件拦截。
 * 在 .env.local 设置 AUTH_BYPASS=true（可选同时设 NEXT_PUBLIC_AUTH_BYPASS=true 以便前端展示提示条）。
 * ⚠️ 切勿在生产环境或公网部署开启。
 */
function truthyEnv(v: string | undefined): boolean {
  if (v == null) return false;
  const s = String(v).trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes" || s === "on";
}

export function isAuthBypassEnabled(): boolean {
  // Edge Middleware 有时只稳定读到 NEXT_PUBLIC_*，建议两个都设
  return (
    truthyEnv(process.env.AUTH_BYPASS) ||
    truthyEnv(process.env.NEXT_PUBLIC_AUTH_BYPASS)
  );
}
