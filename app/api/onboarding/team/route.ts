import { NextResponse } from "next/server";
import { createSupabaseAuthServerClient } from "@/lib/supabaseAuthServer";
import { getSupabaseAdmin } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const { teamName } = (await req.json()) as { teamName?: string };
    const fromBody = String(teamName || "").trim();

    const auth = await createSupabaseAuthServerClient();
    const {
      data: { user },
    } = await auth.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const supabase = getSupabaseAdmin();
    const email = String(user.email || "").trim().toLowerCase();
    if (!email) return NextResponse.json({ error: "user email is missing" }, { status: 400 });

    const { data: existingMembershipRaw } = await supabase
      .from("team_members")
      .select("team_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();
    const existingMembership = existingMembershipRaw as { team_id: string } | null;
    if (existingMembership?.team_id) {
      return NextResponse.json({ ok: true, teamId: existingMembership.team_id });
    }

    // 邮箱验证开启时，注册请求里 team 会写在 user_metadata.team_name，登录后再调此接口
    const name =
      fromBody || String(user.user_metadata?.team_name || "").trim();
    if (!name) return NextResponse.json({ error: "teamName is required" }, { status: 400 });

    const { data: teamRaw, error: teamError } = await supabase
      .from("teams")
      .insert({ name, created_by: user.id } as never)
      .select("id")
      .single();
    if (teamError) throw teamError;
    const team = teamRaw as { id: string };

    const { error: memberError } = await supabase.from("team_members").insert({
      team_id: team.id,
      user_id: user.id,
      email,
      full_name: String(user.user_metadata?.full_name || ""),
      role: "owner",
      status: "active",
    } as never);
    if (memberError) throw memberError;

    return NextResponse.json({ ok: true, teamId: String(team.id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

