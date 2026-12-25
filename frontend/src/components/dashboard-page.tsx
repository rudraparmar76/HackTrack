import { PageBanner, type Scene } from "./page-banner";
import type { ReactNode } from "react";
import styles from "./workspace.module.css";
import layout from "./dashboard-page.module.css";

type HeaderProps = {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
};

export function DashboardHeading({ title, subtitle, action }: HeaderProps) {
  return (
    <header className={layout.header}>
      <div>
        <h1>{title}</h1>
        {subtitle && <div className={layout.subtitle}>{subtitle}</div>}
      </div>
      {action}
    </header>
  );
}

export function DashboardPage({ scene, children, ...header }: HeaderProps & { children: ReactNode; scene?: Scene }) {
  if (scene) {
    return (
      <div className={`${styles.workspace} space-y-5 pb-8`}>
        <PageBanner scene={scene} title={header.title} subtitle={header.subtitle}>{header.action}</PageBanner>
        {children}
      </div>
    );
  }
  return (
    <div className={`${styles.workspace} ${styles.toolPage} ${layout.page}`}>
      <DashboardHeading {...header} />
      {children}
    </div>
  );
}
