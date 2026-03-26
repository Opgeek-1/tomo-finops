"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { createSupabaseAuthBrowserClient } from "@/lib/supabaseAuthBrowser";
import type { Messages } from "@/lib/i18n";

export default function ProfileSettingsPanel({
  initialName,
  initialEmail,
  demoMode = false,
  copy,
}: {
  initialName: string;
  initialEmail: string;
  demoMode?: boolean;
  copy: Messages["profilePanel"];
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState<"name" | "email" | "password" | "logout" | "">("");

  const supabase = demoMode ? null : createSupabaseAuthBrowserClient();

  const updateName = async () => {
    if (demoMode || !supabase) return;
    setLoading("name");
    setStatus("");
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    setLoading("");
    if (error) return setStatus(error.message);
    setStatus(copy.statusName);
    router.refresh();
  };

  const updateEmail = async () => {
    if (demoMode || !supabase) return;
    setLoading("email");
    setStatus("");
    const { error } = await supabase.auth.updateUser({ email: email.trim() });
    setLoading("");
    if (error) return setStatus(error.message);
    setStatus(copy.statusEmail);
  };

  const updatePassword = async () => {
    if (demoMode || !supabase) return;
    setLoading("password");
    setStatus("");
    const { error } = await supabase.auth.updateUser({ password });
    setLoading("");
    if (error) return setStatus(error.message);
    setPassword("");
    setStatus(copy.statusPassword);
  };

  const signOut = async () => {
    if (demoMode || !supabase) return;
    setLoading("logout");
    setStatus("");
    const { error } = await supabase.auth.signOut();
    setLoading("");
    if (error) return setStatus(error.message);
    router.push("/auth");
    router.refresh();
  };

  return (
    <div className="cardContainer">
      <div className="innerContainer" style={{ display: "grid", gap: 14 }}>
        <h2 style={{ margin: 0 }}>{copy.heading}</h2>
        {demoMode ? (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              background: "color-mix(in srgb, #f59e0b 18%, var(--surface))",
              border: "1px solid color-mix(in srgb, #f59e0b 35%, transparent)",
              fontSize: 13,
            }}
          >
            {copy.demoBanner}
          </div>
        ) : null}
        <label style={{ display: "grid", gap: 6, fontSize: 13, color: "var(--muted)" }}>
          {copy.name}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={demoMode}
            style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "8px 10px", background: "var(--surface)" }}
          />
        </label>
        <div>
          <Button onClick={updateName} disabled={demoMode} loading={loading === "name"} loadingText={copy.loadingSave}>
            {copy.saveName}
          </Button>
        </div>

        <label style={{ display: "grid", gap: 6, fontSize: 13, color: "var(--muted)" }}>
          {copy.email}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={demoMode}
            style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "8px 10px", background: "var(--surface)" }}
          />
        </label>
        <div>
          <Button onClick={updateEmail} disabled={demoMode} loading={loading === "email"} loadingText={copy.loadingEmail}>
            {copy.changeEmail}
          </Button>
        </div>

        <label style={{ display: "grid", gap: 6, fontSize: 13, color: "var(--muted)" }}>
          {copy.newPassword}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={copy.placeholderPassword}
            disabled={demoMode}
            style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "8px 10px", background: "var(--surface)" }}
          />
        </label>
        <div>
          <Button onClick={updatePassword} disabled={demoMode} loading={loading === "password"} loadingText={copy.loadingPassword}>
            {copy.updatePassword}
          </Button>
        </div>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
          <Button variant="secondary" onClick={signOut} disabled={demoMode} loading={loading === "logout"} loadingText={copy.loadingSignOut}>
            {copy.signOut}
          </Button>
        </div>

        {status ? <div style={{ color: "var(--muted)", fontSize: 13 }}>{status}</div> : null}
      </div>
    </div>
  );
}
