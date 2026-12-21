export const discoveryPlatforms = [
  "Devfolio", "DevPost", "Unstop", "MLH", "Hack Club", "ETHGlobal", "Hack2Skill",
  "DoraHacks", "HackerEarth", "DevX", "Internshala", "University", "Independent",
];

export const featuredPlatforms = discoveryPlatforms.slice(0, 7).map(platform => ({
  name: platform === "DevPost" ? "Devpost" : platform,
  href: "/discover?platform=" + encodeURIComponent(platform.toLowerCase()),
}));
