import Link from "next/link";
import styles from "./landing.module.css";
import Button from "@/components/ui/Button";
import { getLocale } from "@/lib/i18n/server";
import { getMessages } from "@/lib/i18n";

export default async function LandingPage() {
  const t = getMessages(await getLocale());

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <p className={styles.heroBrand}>{t.landing.brand}</p>
          <h1 className={styles.heroTitle}>{t.landing.title}</h1>
          <p className={styles.heroDesc}>{t.landing.desc}</p>
          <div className={styles.heroActions}>
            <Link href="/auth">
              <Button>{t.landing.cta}</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
