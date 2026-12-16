export const stages = [
  { id: "interested", label: "Interested" },
  { id: "registered", label: "Registered" },
  { id: "ideating", label: "Ideating" },
  { id: "building", label: "Building" },
  { id: "submitted", label: "Submitted" },
  { id: "result", label: "Result" },
];

export function stageIndex(status: string) {
  if (["won", "lost", "withdrew", "completed", "finished", "closed", "archived"].includes(status)) return stages.length - 1;
  return Math.max(0, stages.findIndex(stage => stage.id === status));
}
