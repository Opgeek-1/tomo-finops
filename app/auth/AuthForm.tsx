"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/Button";
import styles from "./auth.module.css";
import { createSupabaseAuthBrowserClient } from "@/lib/supabaseAuthBrowser";
import type { Messages } from "@/lib/i18n";

type Mode = "login" | "register";

async function postOnboardingTeam(teamName: string, errCreate: string) {
  const setupRes = await fetch("/api/onboarding/team", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ teamName }),
  });
  const setupData = (await setupRes.json()) as { error?: string };
  if (!setupRes.ok) {
    throw new Error(setupData?.error || errCreate);
  }
}

export default function AuthForm({ auth }: { auth: Messages["auth"] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setMessage(auth.errEmailPassword);
      return;
    }
    if (mode === "register" && !name.trim()) {
      setMessage(auth.errName);
      return;
    }
    if (mode === "register" && !teamName.trim()) {
      setMessage(auth.errTeam);
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const supabase = createSupabaseAuthBrowserClient();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const metaTeam = user?.user_metadata?.team_name;
        await postOnboardingTeam(
          typeof metaTeam === "string" ? metaTeam.trim() : "",
          auth.errTeamCreate
        );
      } else {
        const { data: signUpData, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
              team_name: teamName.trim(),
            },
          },
        });
        if (error) throw error;
        if (!signUpData.session) {
          setMessage(auth.registerEmailConfirm);
          return;
        }
        await postOnboardingTeam(teamName.trim(), auth.errTeamCreate);
      }
      const redirectTo = searchParams.get("redirectTo") || "/app";
      router.push(redirectTo);
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : auth.errAuth;
      if (msg.includes("Missing NEXT_PUBLIC_SUPABASE")) {
        setMessage(auth.errEnv);
      } else {
        setMessage(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <section className={styles.card}>
        <h1 className={styles.title}>{auth.title}</h1>
        <p className={styles.subtitle}>{auth.subtitle}</p>

        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${mode === "login" ? styles.tabActive : ""}`}
            type="button"
            onClick={() => setMode("login")}
          >
            {auth.tabLogin}
          </button>
          <button
            className={`${styles.tab} ${mode === "register" ? styles.tabActive : ""}`}
            type="button"
            onClick={() => setMode("register")}
          >
            {auth.tabRegister}
          </button>
        </div>

        <form className={styles.form} onSubmit={submit}>
          {mode === "register" ? (
            <label className={styles.label}>
              {auth.name}
              <input
                className={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={auth.placeholderName}
              />
            </label>
          ) : null}
          {mode === "register" ? (
            <label className={styles.label}>
              {auth.teamName}
              <input
                className={styles.input}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder={auth.placeholderTeam}
              />
            </label>
          ) : null}
          <label className={styles.label}>
            {auth.email}
            <input
              className={styles.input}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              type="email"
            />
          </label>
          <label className={styles.label}>
            {auth.password}
            <input
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="********"
              type="password"
            />
          </label>
          <Button
            type="submit"
            loading={loading}
            loadingText={mode === "login" ? auth.loadingLogin : auth.loadingRegister}
          >
            {mode === "login" ? auth.submitLogin : auth.submitRegister}
          </Button>
        </form>

        <div className={styles.bottom}>
          <span>{message || auth.hint}</span>
          <Link href="/">{auth.backHome}</Link>
        </div>
      </section>
    </div>
  );
}
