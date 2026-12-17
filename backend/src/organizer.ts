import { get } from "node:https";
import { lookup } from "node:dns";
import ipaddr from "ipaddr.js";
import { publicLink } from "./feeds";

// Only for organizer websites obtained from the MLH/Hack Club feeds.
// No cookies, JS, subresources, arbitrary redirects or second DNS lookup.
export function organizerPage(raw: string, redirect = true): Promise<string> {
  const link = publicLink(raw);
  if (!link) throw new Error("Invalid organizer URL");
  const url = new URL(link);
  return new Promise((resolve, reject) => {
    const req = get(url, {
      agent: false, family: 4, signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "HackTrack public event overview/1.0", Accept: "text/html" },
      lookup: (hostname, _, callback) => {
        lookup(hostname, { family: 4 }, (err: Error | null, ip: string) => {
          if (err || !ipaddr.isValid(ip) || ipaddr.parse(ip).range() !== "unicast") {
            callback(new Error("Unavailable organizer address"), "", 4);
          } else callback(null, ip, 4);
        });
      },
    }, res => {
      res.on("error", reject);
      if (redirect && [301, 302, 307, 308].includes(res.statusCode || 0) && res.headers.location) {
        res.destroy();
        try {
          const next = new URL(res.headers.location, url);
          if (next.hostname.replace(/^www\./, "") !== url.hostname.replace(/^www\./, "")) throw new Error("External redirect");
          resolve(organizerPage(next.href, false));
        } catch (error) { reject(error); }
        return;
      }
      if (res.statusCode !== 200 || !/^text\/html\b/i.test(res.headers["content-type"] || "")) {
        res.destroy();
        reject(new Error("Organizer page unavailable"));
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 2500000) res.destroy(new Error("Page too large"));
        else chunks.push(chunk);
      });
      res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    });
    req.on("error", reject);
  });
}
