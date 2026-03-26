import { NextResponse } from "next/server";
import { createSupabaseAuthServerClient } from "@/lib/supabaseAuthServer";
import { getSupabaseAdmin } from "@/lib/supabaseServer";

async function getMyTeam() {
  const auth = await createSupabaseAuthServerClient();
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (!user) return { error: "unauthorized" as const };
  const supabase = getSupabaseAdmin();
  const { data: meRaw } = await supabase
    .from("team_members")
    .select("team_id,role")
    .or(`user_id.eq.${user.id},email.eq.${String(user.email || "").toLowerCase()}`)
    .limit(1)
    .maybeSingle();
  const me = meRaw as { team_id: string; role: string | null } | null;
  if (!me?.team_id) return { error: "team_not_found" as const };
  return { user, teamId: String(me.team_id), myRole: String(me.role || "member") };
}

export async function GET() {
  try {
    const me = await getMyTeam();
    if ("error" in me) return NextResponse.json({ error: me.error }, { status: me.error === "unauthorized" ? 401 : 404 });

    const supabase = getSupabaseAdmin();
    const { data: team } = await supabase.from("teams").select("id,name").eq("id", me.teamId).maybeSingle();
    const { data: members, error } = await supabase
      .from("team_members")
      .select("id,email,full_name,role,status,created_at")
      .eq("team_id", me.teamId)
      .order("created_at", { ascending: true });
    if (error) throw error;

    return NextResponse.json({
      team: team || null,
      myRole: me.myRole,
      members: members || [],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const me = await getMyTeam();
    if ("error" in me) return NextResponse.json({ error: me.error }, { status: me.error === "unauthorized" ? 401 : 404 });
    if (!["owner", "admin"].includes(me.myRole)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const { email, role } = (await req.json()) as { email?: string; role?: string };
    const targetEmail = String(email || "").trim().toLowerCase();
    const targetRole = String(role || "member");
    if (!targetEmail) return NextResponse.json({ error: "email is required" }, { status: 400 });
    if (!["owner", "admin", "member", "viewer"].includes(targetRole)) {
      return NextResponse.json({ error: "invalid role" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("team_members")
      .upsert(
        {
          team_id: me.teamId,
          email: targetEmail,
          role: targetRole,
          status: "invited",
        } as never,
        { onConflict: "team_id,email" }
      )
      .select("id,email,full_name,role,status,created_at")
      .single();
    if (error) throw error;

    return NextResponse.json({ member: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const me = await getMyTeam();
    if ("error" in me) return NextResponse.json({ error: me.error }, { status: me.error === "unauthorized" ? 401 : 404 });
    if (!["owner", "admin"].includes(me.myRole)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const { memberId, role } = (await req.json()) as { memberId?: string; role?: string };
    const id = String(memberId || "").trim();
    const nextRole = String(role || "").trim();
    if (!id) return NextResponse.json({ error: "memberId is required" }, { status: 400 });
    if (!["owner", "admin", "member", "viewer"].includes(nextRole)) {
      return NextResponse.json({ error: "invalid role" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("team_members")
      .update({ role: nextRole, updated_at: new Date().toISOString() } as never)
      .eq("id", id)
      .eq("team_id", me.teamId)
      .select("id,email,full_name,role,status,created_at")
      .single();
    if (error) throw error;

    return NextResponse.json({ member: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

