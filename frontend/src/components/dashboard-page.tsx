import type { ReactNode } from "react";
import styles from "./workspace.module.css";

export function DashboardPage({ title, subtitle, action, children }: {
  title: string; subtitle: ReactNode; action?: ReactNode; children: ReactNode;
}) {
  return (
    <div className={`${styles.workspace} space-y-5 pb-8`}>
      <div className={styles.heading}>
        <div className="min-w-0">
          <h1 className="font-display text-3xl text-[#1b3a47]">{title}</h1>
          <p className="mt-1 text-sm leading-6 text-[#526672]">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
