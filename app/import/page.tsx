import InvoiceDropzone from "@/components/InvoiceDropzone";
import ManualCostEntry from "@/components/ManualCostEntry";
import styles from "./import.module.css";
import BackButton from "@/components/ui/BackButton";
import AppShell from "@/components/AppShell";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function ImportPage() {
  const t = getMessages(await getLocale());

  return (
    <AppShell current="/import">
      <div className={styles.page}>
        <header className={`${styles.header} cardContainer`}>
          <div className="innerContainer">
            <h1 className={styles.title}>{t.import.title}</h1>
            <p className={styles.subtitle}>{t.import.subtitle}</p>
            <p>
              <BackButton href="/app" label={t.import.back} />
            </p>
          </div>
        </header>

        <main className={`${styles.main} pageContainer`}>
          <InvoiceDropzone copy={t.invoiceDropzone} />
          <div className={`${styles.secondary} cardContainer`}>
            <div className="innerContainer">
              <ManualCostEntry copy={t.manualCostEntry} />
            </div>
          </div>
        </main>
      </div>
    </AppShell>
  );
}
