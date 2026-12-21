import { BadgeCheck, BookOpen, ExternalLink, UsersRound } from "lucide-react";
import { safeWebUrl } from "@/lib/urls";
import styles from "./workspace.module.css";

export type Story = {
  title: string;
  event: string;
  credit: string;
  problem: string;
  solution: string;
  contribution: string;
  link: string;
};
export type Entry = {
  story: Story;
  endorsements: number;
  proof: null | { login: string; controlled: boolean; checkedAt: string; mergedAt: string };
};

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export function PassportCard({ entry }: { entry: Entry }) {
  const { story, proof, endorsements } = entry;
  const link = safeWebUrl(story.link);
  return (
    <article className={styles.panel + " space-y-6"}>
      <header className="space-y-3 border-b border-[#eedecd] pb-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#8e441b]">
          <BookOpen size={18} aria-hidden />
          {story.event}
        </div>
        <h2 className="font-display text-3xl leading-tight">{story.title}</h2>
        <p className="text-sm text-[#516875]">
          By <strong className="text-[#1b3a47]">{story.credit}</strong> · Self-reported case study
        </p>
      </header>
      {[
        ["The problem", story.problem],
        ["What we built", story.solution],
      ].map(([label, body]) => (
        <section className="space-y-1" key={label}>
          <h3 className="text-lg font-bold">{label}</h3>
          <p className="whitespace-pre-wrap leading-7 text-[#415965]">{body}</p>
        </section>
      ))}
      <section className="space-y-3 rounded-2xl bg-[#fff6ec] p-4 sm:p-5">
        <h3 className="text-lg font-bold">My contribution</h3>
        <p className="whitespace-pre-wrap leading-7">{story.contribution}</p>
        {endorsements > 0 ? (
          <p className="flex items-center gap-2 text-sm font-bold text-[#1f664e]">
            <UsersRound size={17} aria-hidden />
            Teammate-endorsed · {endorsements} {endorsements === 1 ? "teammate" : "teammates"}
          </p>
        ) : (
          <p className="text-sm font-bold text-[#864517]">Self-reported contribution</p>
        )}
      </section>
      <section className="space-y-2">
        <h3 className="text-lg font-bold">Contribution evidence</h3>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-2 text-sm font-bold text-[#884217] underline underline-offset-4"
          >
            <span>{link}</span>
            <ExternalLink size={16} className="shrink-0" aria-hidden />
          </a>
        )}
        {proof ? (
          <div className="space-y-1 rounded-2xl bg-[#eaf6ef] p-4 text-sm leading-6 text-[#215541]">
            <strong className="flex items-center gap-2">
              <BadgeCheck className="shrink-0" size={19} aria-hidden />
              Independently verified · GitHub
            </strong>
            <p>
              GitHub confirmed a pull request by @{proof.login} merged on {date(proof.mergedAt)}.{" "}
              {proof.controlled
                ? "The publisher also demonstrated control of this GitHub account."
                : "The publisher’s connection to this GitHub account is unverified."}
            </p>
            <p>
              Checked {date(proof.checkedAt)}. This check covers the pull request only. Event participation,
              results and written claims remain unverified.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#516875]">Author-provided link · No independent verification</p>
        )}
      </section>
    </article>
  );
}
