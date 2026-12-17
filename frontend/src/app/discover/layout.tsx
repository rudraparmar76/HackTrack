import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discover Hackathons | HackTrack",
  description:
    "Browse hackathons from MLH, Hack Club, Hack2Skill, ETHGlobal, Devfolio, Unstop and DevPost. Filter by city, platform, prize pool, and mode.",
};

export default function DiscoverLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
