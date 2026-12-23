export type Dates = {
  id: string;
  name: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  submission_deadline: string | null;
  result_date: string | null;
};
export function milestones(event: Dates) {
  const rows = [
    ["registration_deadline", "Registration deadline"],
    ["start_date", "Event starts"],
    ["end_date", "Event ends"],
    ["submission_deadline", "Submission deadline"],
    ["result_date", "Results"],
  ] as const;
  return rows
    .flatMap(([key, label]) => {
      const date = event[key]?.slice(0, 10);
      if (!date || !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))) return [];
      return [{ date, key, label }];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

const escapeText = (v: string) =>
  v
    .replace(/\\/g, "\\\\")
    .replace(/[\r\n]+/g, "\\n")
    .replace(/([,;])/g, "\\$1");
function fold(line: string) {
  let current = "",
    length = 0;
  const encoder = new TextEncoder();
  for (const c of line) {
    const n = encoder.encode(c).length;
    if (length + n > 75) {
      current += "\r\n ";
      length = 1;
    }
    current += c;
    length += n;
  }
  return current;
}
export function calendar(event: Dates, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const id = encodeURIComponent(event.id);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HackTrack//Event dates//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:HackTrack",
    ...milestones(event).flatMap(({ date, key, label }) => [
      "BEGIN:VEVENT",
      "UID:" + id + "-" + key + "@hack-track.tech",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + date.replaceAll("-", ""),
      "DTEND;VALUE=DATE:" +
        new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10).replaceAll("-", ""),
      "SUMMARY:" + escapeText(event.name + " · " + label),
      "URL:https://www.hack-track.tech/hackathon/" + id,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
