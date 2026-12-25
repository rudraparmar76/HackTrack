import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Progress } from "@/components/ui/progress";
import styles from "./workspace.module.css";

export function WorkspaceHeader({ icon: Icon, title, subtitle, action }: {
  icon?: LucideIcon; title: string; subtitle?: ReactNode; action?: ReactNode;
}) {
  return (
    <header className={styles.heading}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {Icon && (
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#ffeddf] text-[#8b451d]">
            <Icon size={21} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight">{title}</h2>
          {subtitle && <p className="mt-1 text-sm leading-5 text-[#526672]">{subtitle}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}

export function Completion({ completed, total, label }: { completed: number; total: number; label: string }) {
  const percent = total ? Math.round(completed * 100 / total) : 0;
  return (
    <div className="flex items-center gap-3">
      <Progress aria-label={label} value={percent} className="h-2 bg-[#e8efeb] [&>div]:bg-[#398065]" />
      <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums text-[#24614e]">{percent}%</span>
    </div>
  );
}

export function EmptyPanel({ icon: Icon, title, children }: {
  icon?: LucideIcon; title: string; children: ReactNode;
}) {
  return (
    <div className={Icon ? "flex flex-col items-center rounded-2xl border border-dashed border-[#decaba] bg-[#fffbf7] px-4 py-9 text-center" : "rounded-[12px] bg-[#f4f7f3] px-5 py-6"}>
      {Icon && <Icon size={28} className="mb-3 text-[#9b552e]" aria-hidden="true" />}
      <h3 className="font-display text-base">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-6 text-[#526672]">{children}</p>
    </div>
  );
}
