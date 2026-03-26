import AppShell from "@/components/AppShell";
import CategoriesManager from "@/components/CategoriesManager";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function CategoriesPage() {
  const t = getMessages(await getLocale());
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("transactions")
    .select("id,date,category,service_name,description,amount,amount_usd,currency,type,account")
    .order("date", { ascending: false })
    .limit(3000);
  const rows = (data || []).map((r) => {
    const row = r as Record<string, unknown>;
    return {
      id: String(row.id || ""),
      date: String(row.date || new Date().toISOString()),
      category: String(row.category || "Data & API"),
      serviceName: String(row.service_name || ""),
      description: String(row.description || ""),
      amount: Number(row.amount || 0),
      amountUsd: row.amount_usd == null ? null : Number(row.amount_usd),
      currency: String(row.currency || "USD"),
      type: String(row.type || "expense"),
      account: String(row.account || "dev"),
    };
  });

  return (
    <AppShell current="/categories">
      <div className="pageContainer">
        <h1>{t.categories.title}</h1>
        <CategoriesManager initialRows={rows} copy={t.categoriesManager} />
      </div>
    </AppShell>
  );
}

