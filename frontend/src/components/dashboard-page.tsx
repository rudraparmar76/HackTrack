import { PageBanner, type Scene } from "@/components/page-banner";
import type { ReactNode } from "react";
import styles from "./workspace.module.css";

export function DashboardPage({
  title,
  subtitle,
  scene = "compass",
  action,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  scene?: Scene;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`${styles.workspace} space-y-5 pb-8`}>
      <PageBanner title={title} subtitle={subtitle} scene={scene}>
        {action}
      </PageBanner>
      {children}
    </div>
  );
}
