import ui from "@/components/ui/ui.module.css";
import type { ReactNode } from "react";

export default function Section({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={ui.section}>
      <header className={ui.sectionHeader}>
        <div>
          <h2 className={ui.sectionTitle}>{title}</h2>
          {description ? <p className={ui.sectionDesc}>{description}</p> : null}
        </div>
        {actions ? <div>{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}
