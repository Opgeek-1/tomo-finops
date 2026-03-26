import type { ReactNode } from "react";
import { checkAppAccess } from "@/lib/auth/guard";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const access = await checkAppAccess();
  if (!access.allow) {
    redirect("/auth?redirectTo=/app");
  }
  return <>{children}</>;
}

