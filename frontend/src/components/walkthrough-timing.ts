// Both edits use the same narration and scene boundaries, in seconds.
export const scenes = {
  intro: 0,
  radar: 12.47,
  importBrief: 15.52,
  calendar: 19.2,
  ideas: 26.1,
  scope: 32.74,
  prizes: 36.1,
  teammates: 39.5,
  copilot: 44.74,
  github: 50.24,
  analysis: 55.97,
  warRoom: 68.6,
  pitch: 72.15,
  guardian: 75.1,
  passport: 87.34,
} as const;

export const duration = 96;
export const minutes = Math.floor(duration / 60);
export const seconds = duration % 60;
