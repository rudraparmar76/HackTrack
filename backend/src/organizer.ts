import { get } from "node:https";
import { lookup } from "node:dns";
import ipaddr from "ipaddr.js";
import { publicLink } from "./feeds";

export function routable(ip: string) {
  return ipaddr.IPv4.isValid(ip) && ipaddr.parse(ip).range() === "unicast"
    && !/^198\.(18|19)\./.test(ip) && ip !== "168.63.129.16";
}

export type PublicPage = { status: number; html: string; media: boolean; login: boolean };

// No cookies, JS, subresources, arbitrary redirects or second DNS lookup.
export function publicPage(raw: string, redirect = true): Promise<PublicPage> {
  const link = publicLink(raw);
  if (!link) throw new Error("Invalid public URL");
  const url = new URL(link);
  const videoId = new URL(raw).searchParams.get("v");
  if (url.hostname === "www.youtube.com" && url.pathname === "/watch" && videoId && /^[\w-]{11}$/.test(videoId)) {
    url.searchParams.set("v", videoId);
  }
  return new Promise((resolve, reject) => {
    const req = get(url, {
      agent: false, family: 4, signal: AbortSignal.timeout(7000),
      headers: { "User-Agent": "HackTrack public event overview/1.0", Accept: "text/html" },
      lookup: (hostname, _, callback) => {
        lookup(hostname, { family: 4 }, (err: Error | null, ip: string) => {
          if (err || !routable(ip)) {
            callback(new Error("Unavailable organizer address"), "", 4);
          } else callback(null, ip, 4);
        });
      },
    }, res => {
      res.on("error", reject);
      const status = res.statusCode || 0;
      const media = /^video\//i.test(res.headers["content-type"] || "");
      if (redirect && [301, 302, 303, 307, 308].includes(status) && res.headers.location) {
        res.destroy();
        try {
          const next = new URL(res.headers.location, url);
          if (/\/(?:login|sign-?in|auth)(?:[/?]|$)/i.test(next.pathname)) {
            resolve({ status, html: "", media, login: true });
          } else if (next.hostname.replace(/^www\./, "") === url.hostname.replace(/^www\./, "") && !next.search) {
            resolve(publicPage(next.href, false));
          } else resolve({ status, html: "", media, login: false });
        } catch (error) { reject(error); }
        return;
      }
      if (res.statusCode !== 200 || !/^text\/html\b/i.test(res.headers["content-type"] || "")) {
        res.destroy();
        resolve({ status, html: "", media, login: false });
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 2500000) res.destroy(new Error("Page too large"));
        else chunks.push(chunk);
      });
      res.on("end", () => resolve({ status, html: Buffer.concat(chunks).toString("utf8"), media, login: false }));
    });
    req.on("error", reject);
  });
}

export async function organizerPage(raw: string, redirect = true) {
  const page = await publicPage(raw, redirect);
  if (!page.html) throw new Error("Organizer page unavailable");
  return page.html;
}
