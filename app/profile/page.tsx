import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { createSupabaseAuthServerClient } from "@/lib/supabaseAuthServer";
import ProfileSettingsPanel from "@/components/ProfileSettingsPanel";
import { isAuthBypassEnabled } from "@/lib/auth/bypass";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function ProfilePage() {
  const locale = await getLocale();
  const t = getMessages(locale);
  const bypass = isAuthBypassEnabled();
  const supabase = await createSupabaseAuthServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user && !bypass) redirect("/auth?redirectTo=/profile");

  const initialName = user ? String(user.user_metadata?.full_name || "") : "Demo";
  const initialEmail = user ? String(user.email || "") : "demo@local";
  const demoMode = Boolean(bypass && !user);

  return (
    <AppShell current="/profile">
      <div className="pageContainer">
        <h1>{t.profile.title}</h1>
        <ProfileSettingsPanel
          initialName={initialName}
          initialEmail={initialEmail}
          demoMode={demoMode}
          copy={t.profilePanel}
        />
      </div>
    </AppShell>
  );
}

