import AppShell from "@/components/AppShell";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { createSupabaseAuthServerClient } from "@/lib/supabaseAuthServer";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { redirect } from "next/navigation";
import TeamMembersManager from "@/components/TeamMembersManager";
import { isAuthBypassEnabled } from "@/lib/auth/bypass";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function SettingsPage() {
  const locale = await getLocale();
  const t = getMessages(locale);
  const bypass = isAuthBypassEnabled();
  const auth = await createSupabaseAuthServerClient();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user && !bypass) redirect("/auth?redirectTo=/settings");

  const supabase = getSupabaseAdmin();
  const { data: meRaw } = user
    ? await supabase
        .from("team_members")
        .select("team_id,role")
        .or(`user_id.eq.${user.id},email.eq.${String(user.email || "").toLowerCase()}`)
        .limit(1)
        .maybeSingle()
    : { data: null };
  const me = meRaw as { team_id: string; role: string | null } | null;

  const teamId = String(me?.team_id || "");
  let teamName = "";
  let members: Array<{
    id: string;
    email: string;
    full_name?: string | null;
    role: "owner" | "admin" | "member" | "viewer";
    status: string;
    created_at: string;
  }> = [];

  if (teamId) {
    const { data: teamRaw } = await supabase.from("teams").select("name").eq("id", teamId).maybeSingle();
    const team = teamRaw as { name: string } | null;
    teamName = String(team?.name || "");
    const { data: mRows } = await supabase
      .from("team_members")
      .select("id,email,full_name,role,status,created_at")
      .eq("team_id", teamId)
      .order("created_at", { ascending: true });
    members = ((mRows || []) as Array<Record<string, unknown>>).map((m) => ({
      id: String(m.id || ""),
      email: String(m.email || ""),
      full_name: m.full_name ? String(m.full_name) : null,
      role: (String(m.role || "member") as "owner" | "admin" | "member" | "viewer"),
      status: String(m.status || "active"),
      created_at: String(m.created_at || ""),
    }));
  }

  return (
    <AppShell current="/settings">
      <div className="pageContainer">
        <h1>{t.settings.title}</h1>
        <LanguageSwitcher
          locale={locale}
          labels={{
            languageTitle: t.settings.languageTitle,
            languageDesc: t.settings.languageDesc,
            languageEn: t.settings.languageEn,
            languageZh: t.settings.languageZh,
          }}
        />
        {bypass && !user ? (
          <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 16 }}>
            {t.settings.teamDemo}
          </p>
        ) : null}
        <TeamMembersManager
          initialTeamName={teamName}
          initialMyRole={String(me?.role || "member")}
          initialMembers={members}
          demoMode={Boolean(bypass && !user)}
          copy={t.team}
        />
      </div>
    </AppShell>
  );
}

