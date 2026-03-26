import { createSupabaseAuthServerClient } from "@/lib/supabaseAuthServer";
import { isAuthBypassEnabled } from "@/lib/auth/bypass";

export type AuthGuardResult = {
  allow: boolean;
  reason?: string;
};

export async function checkAppAccess(): Promise<AuthGuardResult> {
  if (isAuthBypassEnabled()) {
    return { allow: true };
  }
  try {
    const supabase = await createSupabaseAuthServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { allow: false, reason: "unauthorized" };
    return { allow: true };
  } catch {
    return { allow: false, reason: "auth_config_missing" };
  }
}

