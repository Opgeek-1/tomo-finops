#!/usr/bin/env node
/**
 * 删除 Supabase 中所有登录账号（auth.users）及本项目的团队数据（team_members → teams）。
 * 需要 SUPABASE_SERVICE_ROLE_KEY（切勿提交到 git）。
 *
 * 用法：
 *   node scripts/delete-all-auth-users.mjs
 *   node scripts/delete-all-auth-users.mjs --dry-run
 *   node scripts/delete-all-auth-users.mjs --auth-only   # 只删 Auth 用户，不动 public 表
 *
 * 环境变量从项目根目录 .env 读取（NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY）。
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dirname, "..", ".env");

function loadEnv() {
  if (!existsSync(envPath)) {
    console.error("找不到 .env：", envPath);
    process.exit(1);
  }
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i === -1) continue;
    const key = t.slice(0, i).trim();
    let val = t.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

const dryRun = process.argv.includes("--dry-run");
const authOnly = process.argv.includes("--auth-only");

async function deleteAllAuthUsers(supabase) {
  let page = 1;
  const perPage = 1000;
  let total = 0;
  for (;;) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw error;
    const users = data?.users ?? [];
    if (users.length === 0) break;
    for (const u of users) {
      if (dryRun) {
        console.log("[dry-run] 将删除 Auth 用户:", u.id, u.email ?? "");
      } else {
        const { error: delErr } = await supabase.auth.admin.deleteUser(u.id);
        if (delErr) throw delErr;
        console.log("已删除 Auth 用户:", u.id, u.email ?? "");
      }
      total++;
    }
    if (users.length < perPage) break;
    page++;
  }
  console.log(dryRun ? `[dry-run] Auth 用户合计: ${total}` : `Auth 用户已删除: ${total} 个`);
}

async function deletePublicTeamData(supabase) {
  if (dryRun) {
    console.log("[dry-run] 将清空 public.team_members 与 public.teams（未执行）");
    return;
  }
  // PostgREST 要求带过滤条件；created_at 必有
  const delMembers = await supabase
    .from("team_members")
    .delete()
    .gte("created_at", "1970-01-01T00:00:00Z");
  if (delMembers.error) {
    console.warn("清空 team_members 失败（若表不存在可忽略）:", delMembers.error.message);
  } else {
    console.log("已清空 team_members");
  }
  const delTeams = await supabase
    .from("teams")
    .delete()
    .gte("created_at", "1970-01-01T00:00:00Z");
  if (delTeams.error) {
    console.warn("清空 teams 失败（若表不存在可忽略）:", delTeams.error.message);
  } else {
    console.log("已清空 teams");
  }
}

async function main() {
  loadEnv();
  const url =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error(
      "请设置 SUPABASE_URL（或 NEXT_PUBLIC_SUPABASE_URL）与 SUPABASE_SERVICE_ROLE_KEY"
    );
    process.exit(1);
  }
  if (dryRun) console.log("*** DRY RUN：不会真正删除 ***\n");

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (!authOnly) await deletePublicTeamData(supabase);
  await deleteAllAuthUsers(supabase);

  console.log("完成。");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
