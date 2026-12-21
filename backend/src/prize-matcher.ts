import type { Clause, Source, Prize } from "./prize-rules";

export type Project = { idea: string; stack: string; evidence: string; manual: string };
export type Answer = "met" | "blocked" | "unknown";
type Status = "confirmed" | "potential" | "incompatible";
const skip = new Set(
  "best use using sponsor prize with that more this build project create into what must have from hackathon track team your users their integration demo code only submit should application solution data requirements api sdk the of and or for to by in an as on at is it are our you can we be with".split(
    " ",
  ),
);
const words = (s: string) => [
  ...new Set(
    (s.toLowerCase().match(/[\p{L}\d][\p{L}\d.+#-]*/gu) || [])
      .map((w) => w.replace(/[.-]+$/, ""))
      .filter((w) => w.length >= 2 && !skip.has(w)),
  ),
];
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\d+#.]+/gu, " ")
    .replace(/\.(?=\s|$)/g, "")
    .trim();
const includes = (s: string, value: string) => (" " + norm(s) + " ").includes(" " + norm(value) + " ");

function assess(rule: Clause, input: Project, answer?: Answer) {
  if (answer === "met") return { state: "met", reason: "Confirmed by your team." };
  if (answer === "blocked") return { state: "blocked", reason: "Your team reported a conflict." };
  if (answer === "unknown") return { state: "unknown", reason: "Marked for review by your team." };
  const line = rule.text.replace(/[.!]+$/, "");
  if (rule.kind === "combination") {
    if (
      /(?:can|may) (?:also )?(?:combine|win multiple)|stacking allowed/i.test(line) &&
      !/\b(?:except|unless|only|if|not)\b/i.test(line)
    )
      return { state: "met", reason: "The rules explicitly allow combinations." };
    return { state: "unknown", reason: "Check this against the other prizes you plan to enter." };
  }
  if (rule.kind === "exclusion") {
    const forbidden = line.match(
      /^(?:(?:you|teams?|projects?) )?(?:cannot|may not|must not|do not) use (?:the )?([\w.+#-]+)(?: api| sdk)?$/i,
    )?.[1];
    if (forbidden && includes(input.stack, forbidden))
      return {
        state: "blocked",
        reason: "Your listed stack includes " + forbidden + ", which this prize excludes.",
      };
    return { state: "unknown", reason: "Confirm that this exclusion does not apply to your team." };
  }
  if (rule.kind === "submission")
    return { state: "unknown", reason: "Confirm this step separately with the organizer." };
  const required = line.match(
    /^(?:(?:teams?|you|projects?|your project) )?(?:must |should )?(?:use|integrate|implement) (?:the )?([\w.+#-]+(?: (?:API|SDK|Cloud|Maps|AI))?)$/i,
  )?.[1];
  if (required) {
    const product = required.replace(/ (API|SDK)$/i, "");
    const proof = input.evidence.split(/[\n.!?]+/).find((s) => {
      if (
        /\b(?:no|not|never|without|plan|planning|planned|will|cannot|could|might|would|if|instead|except|failed|removed|replaced|rather|haven't|isn't|didn't|wasn't|won't)\b/i.test(
          s.replaceAll("’", "'"),
        )
      )
        return false;
      const target = norm(s).replace(
        /\b(?:used|integrated|implemented|deployed|built with|uses) (?:the )?/g,
        " implemented ",
      );
      return includes(target, "implemented " + required);
    });
    if (proof) return { state: "met", reason: "Team evidence mentions implementation of " + required + "." };
    if (includes(input.stack, product))
      return { state: "unknown", reason: product + " is in your stack. Confirm how you used it." };
  }
  return { state: "unknown", reason: "Check this condition against your implementation." };
}

function match(prize: Prize, project: Project, answers: Record<string, Answer>) {
  const checks = prize.clauses.map((c) => ({ ...c, ...assess(c, project, answers[c.id]) }));
  const pending = checks.filter((c) => c.state === "unknown");
  const blocked = checks.some((c) => c.state === "blocked");
  const concrete = checks.some((c) => c.kind === "requirement" || c.kind === "submission");
  const status: Status = blocked ? "incompatible" : concrete && !pending.length ? "confirmed" : "potential";
  const terms = words([prize.sponsor, prize.title, ...checks.map((c) => c.text)].join(" "));
  const stack = terms.filter((w) => includes(project.stack, w)).slice(0, 4);
  const idea = terms.filter((w) => includes(project.idea, w) && !stack.includes(w)).slice(0, 4);
  const reasons = [];
  if (stack.length) reasons.push("Stack overlap · " + stack.join(", "));
  if (idea.length) reasons.push("Idea overlap · " + idea.join(", "));
  if (blocked) reasons.push("Resolve the conflicting condition before entering.");
  else if (!concrete) reasons.push("No clear entry requirements published. Check the official rules.");
  else if (pending.length)
    reasons.push(
      pending.length === 1
        ? "1 condition still needs review."
        : pending.length + " conditions still need review.",
    );
  else reasons.push("Your team’s evidence and confirmations cover the listed conditions.");
  const label = "[" + (prize.sponsor ? prize.sponsor + " · " : "") + prize.title + "] ";
  const tasks = pending.map((c) => {
    const title =
      c.kind === "exclusion"
        ? "Check exclusion"
        : c.kind === "combination"
          ? "Check prize combinations"
          : c.kind === "submission"
            ? "Complete submission step"
            : "Meet requirement";
    return label + title + " — " + c.text;
  });
  if (!concrete) tasks.push(label + "Verify prize eligibility and entry steps with the organizer");
  return {
    ...prize,
    checks,
    status,
    reasons,
    tasks: blocked ? [] : tasks,
    score: stack.length * 2 + idea.length,
  };
}

export function buildReport(project: Project, source: Source, answers: Record<string, Answer> = {}) {
  const rank = { confirmed: 0, potential: 1, incompatible: 2 };
  const matches = source.prizes
    .map((prize) => match(prize, project, answers))
    .sort((a, b) => rank[a.status] - rank[b.status] || b.score - a.score);
  return { project, source, answers, matches };
}
export type Report = ReturnType<typeof buildReport>;
