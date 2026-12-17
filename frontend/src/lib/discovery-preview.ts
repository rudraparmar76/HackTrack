// Search snippets can start or end inside a Markdown span. Keep this plain
// text separate from the full event description saved when a user tracks it.
const entities: Record<string, string> = {
  "&amp;": "&", "&nbsp;": " ", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">",
  "&#39;": "'", "&#x27;": "'",
};

function plainText(source: string) {
  return source
    .replace(/<br\s*\/?>|<\/(?:p|li|div|h[1-6])>/gi, "\n")
    .replace(/<\/?[a-z][^<>\n]{0,500}>/gi, " ")
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, "")
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/&[#\w]+;/g, entity => entities[entity.toLowerCase()] ?? entity)
    .replace(/\\([*#_~])/g, "$1")
    .replace(/\*{2,}|_{2,}|~{2,}|\x60+|#{2,}/g, "")
    .replace(/(^|[^\p{L}\p{N}])([*_])([^*_\n]+)\2(?=$|[^\p{L}\p{N}])/gu, "$1$3")
    .replace(/^[ \t]*(?:[>#•▪*-]|\d+[.)])[ \t\u00a0]+/gm, "")
    .replace(/[^\S\n]+/g, " ")
    .trim();
}

const heading = /^(?:[\u{1f4c6}\u{1f4c5}]\s*)?(?:important dates|key dates|(?:event )?overview|description|about(?: the (?:event|hackathon|opportunity))?|highlights)\s*:?$/iu;
const registration = /^(?:registrations?(?: opens?| starts?| start date| deadline| closes?)?|starts|register by)\s*:/i;
const schedule = /^(?:hackathon|event|competition)(?: dates?| begins| starts?| start date| ends?| end date| timing)\s*:|^\d+[- ]hour hackathon\s*:/i;

export function discoveryPreview(description: string | null, name: string, hasRegistrationDate: boolean) {
  if (!description) return "";
  const parts = plainText(description.slice(0, 2400))
    // Some sources flatten the entire schedule into a single line.
    .split(/\n+|\s+[-·]\s+(?=[\w -]{1,60}:)/)
    .map(line => line.trim().replace(/\s+-$/, ""))
    .filter(line => line && !heading.test(line) && !line.endsWith(":")
      && !/\bjoin (?:the |our )?whatsapp\b/i.test(line)
      && !/^(?:online|offline|hybrid)$/i.test(line) && line.toLowerCase() !== name.toLowerCase());
  if (!parts.length) return "";

  const details = parts.filter(line => !registration.test(line));
  const prose = details.find(line => (line.length >= 50 || /[.!?]$/.test(line))
    && !/^[\w -]{1,60}:/.test(line)
    && !/^(?:participants must complete registration|about |register now)/i.test(line));
  if (prose) return prose;

  const event = details.find(line => schedule.test(line));
  if (event) {
    const end = details.find(line => /^(?:hackathon|event|competition) end(?:s| date)?:/i.test(line));
    if (end && /^(?:hackathon|event|competition) (?:begins|starts?|start date):/i.test(event)) {
      const date = (line: string) => line.slice(line.indexOf(":") + 1).replace(/,?\s+\d{1,2}:\d{2}.*$/, "").trim();
      return [date(event), date(end)].join(" – ");
    }
    return event.split(/ - (?=[A-Za-z])/)[0].replace(/: +/, " · ");
  }
  const fallback = details[0] || (!hasRegistrationDate ? parts[0] : "");
  return fallback.replace(/: +(?=\d)/, " · ");
}
