const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const month = months.map((m) => m + "[a-z]*").join("|");
function dateIn(line: string) {
  const normalized = line.replace(/(\d)(st|nd|rd|th)\b/gi, "$1").replace(/[,\s]+/g, " ");
  const iso = normalized.match(/\b(20\d\d)[/-](\d{1,2})[/-](\d{1,2})\b/);
  const local = normalized.match(
    new RegExp("\\b(?:(\\d{1,2})[ -](" + month + ")|(" + month + ")[ -](\\d{1,2}))[ -](20\\d\\d)\\b", "i"),
  );
  if (!iso && !local) return "";
  const y = iso?.[1] || local![5];
  const m = iso ? Number(iso[2]) : months.indexOf((local![2] || local![3]).toLowerCase().slice(0, 3)) + 1;
  const d = Number(iso?.[3] || local![1] || local![4]);
  const value = y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  return Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value) ? value : "";
}

export const importLabels = {
  name: "Event name",
  url: "Event website",
  registration_deadline: "Registration deadline",
  start_date: "Event starts",
  end_date: "Event ends",
  submission_deadline: "Submission deadline",
  result_date: "Results",
  team_size_min: "Minimum team size",
  team_size_max: "Maximum team size",
  prize_pool: "Prize pool",
  description: "Description",
};
export type Imported = Partial<Record<keyof typeof importLabels, string>>;
export function parseEventText(raw: string) {
  const lines = raw
    .slice(0, 30000)
    .split(/\r?\n/)
    .map((x) => x.replace(/[*#]/g, "").trim())
    .filter(Boolean);
  const fields: Imported = {};
  const title =
    lines.find((x) => /^(?:event name|hackathon name|event|subject|title)\s*:/i.test(x)) ||
    lines.find(
      (x) =>
        /\b(?:hackathon|makeathon|hackfest|hackfest|codefest)\b/i.test(x) &&
        x.length <= 100 &&
        !/[:@]/.test(x),
    ) ||
    lines.find((x) => x.length > 2 && x.length <= 100 && !/[:@]/.test(x));
  if (title)
    fields.name = title
      .replace(/^(?:event name|hackathon name|event|subject|title)\s*:\s*/i, "")
      .slice(0, 160);
  const rules: [keyof Imported, RegExp][] = [
    [
      "registration_deadline",
      /\b(?:register by|registration (?:deadline|ends|closes|last date)|apply by|applications? (?:close|deadline)|last date (?:to register|for registration))\b/i,
    ],
    [
      "submission_deadline",
      /\b(?:submit by|submission(?:s)? (?:deadline|closes?|ends?)|deadline (?:to submit|for submissions?))\b/i,
    ],
    ["result_date", /\b(?:results?|winners? announced)\b/i],
    ["start_date", /^(?:(?:hackathon|event|hacking|competition) )?(?:start(?:s| date)?|begins?|kickoff)\b/i],
    ["end_date", /^(?:(?:hackathon|event|hacking|competition) )?(?:end(?:s| date)?|finishes?)\b/i],
  ];
  for (const [index, line] of lines.entries()) {
    const pair = line + " " + (lines[index + 1] || "");
    for (const [key, re] of rules)
      if (!fields[key] && re.test(line)) {
        const date = dateIn(line) || (/[:\-]$/.test(line) ? dateIn(lines[index + 1] || "") : "");
        if (date) fields[key] = date;
      }
    const team = pair.match(/team size\s*[:\-]?\s*(\d{1,2})\s*(?:to|[-–—])\s*(\d{1,2})\b/i);
    if (team && Number(team[1]) > 0 && Number(team[1]) <= Number(team[2])) {
      fields.team_size_min = team[1];
      fields.team_size_max = team[2];
    }
    const prize = line.match(/(?:prize pool|total prizes?)\s*[:\-]\s*(.{1,100})$/i);
    if (prize) fields.prize_pool = prize[1];
    if (
      !fields.url &&
      /^(?:https:|website|event (?:url|link|page)|hackathon link|register (?:at|here))/i.test(line)
    ) {
      const link = line.match(/https:\/\/[^\s<>]+/)?.[0].replace(/[).,;]+$/, "");
      if (link)
        try {
          const u = new URL(link);
          if (!u.username && !u.password && !u.search && !u.hash) fields.url = u.href;
        } catch {
          /* Skip incomplete OCR links. */
        }
    }
  }
  const about = lines.findIndex((l) => /^(?:about(?: the event)?|description)\s*:/i.test(l));
  if (about >= 0)
    fields.description = lines
      .slice(about, about + 4)
      .map((l) => l.replace(/^(?:about(?: the event)?|description)\s*:\s*/i, ""))
      .join("\n")
      .trim()
      .slice(0, 1800);
  return fields;
}
