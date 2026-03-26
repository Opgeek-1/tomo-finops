import { Suspense } from "react";
import AuthForm from "./AuthForm";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function AuthPage() {
  const t = getMessages(await getLocale());
  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Loading…</div>}>
      <AuthForm auth={t.auth} />
    </Suspense>
  );
}
