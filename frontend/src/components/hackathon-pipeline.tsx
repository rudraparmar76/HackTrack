"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  Trophy,
  XCircle,
  LogOut,
  ChevronRight,
  Loader2
} from "lucide-react";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export type PipelineStatus =
  | "interested"
  | "registered"
  | "ideating"
  | "building"
  | "submitted"
  | "won"
  | "lost"
  | "withdrew";

interface HackathonPipelineProps {
  currentStatus: PipelineStatus;
  onUpdate: (data: { status: PipelineStatus; won?: boolean; placement?: string }) => Promise<void>;
}

const STAGES = [
  { id: "interested", label: "Interested" },
  { id: "registered", label: "Registered" },
  { id: "ideating", label: "Ideating" },
  { id: "building", label: "Building" },
  { id: "submitted", label: "Submitted" },
  { id: "result", label: "Result" },
];

export function HackathonPipeline({ currentStatus, onUpdate }: HackathonPipelineProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [placement, setPlacement] = useState("");
  const [resultType, setResultType] = useState<"won" | "lost" | "withdrew" | null>(null);

  // Map backend status to pipeline stage index
  const getStageIndex = (status: PipelineStatus) => {
    switch (status) {
      case "interested": return 0;
      case "registered": return 1;
      case "ideating": return 2;
      case "building": return 3;
      case "submitted": return 4;
      case "won":
      case "lost":
      case "withdrew":
        return 5;
      default:
        return 0; // fallback to interested
    }
  };

  const currentIndex = getStageIndex(currentStatus);

  const handleStageClick = async (stageId: string, idx: number) => {
    if (loading) return;

    if (stageId === "result") {
      setResultDialogOpen(true);
      return;
    }

    setLoading(stageId);
    try {
      await onUpdate({ status: stageId as PipelineStatus });
    } finally {
      setLoading(null);
    }
  };

  const submitResult = async () => {
    if (!resultType) return;
    setLoading("result");
    
    try {
      if (resultType === "won") {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#F4A573', '#9DB67A', '#B0A5D1', '#F5867B']
        });
      }

      await onUpdate({
        status: resultType,
        won: resultType === "won",
        placement: resultType === "won" ? placement : undefined,
      });
      setResultDialogOpen(false);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="sticky top-0 z-40 relative pt-4 pb-2">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-center">
        <div className="flex items-center justify-center overflow-x-auto py-2.5 px-6 scrollbar-hide bg-white/90 backdrop-blur-md border border-[#F0D5BA] rounded-full shadow-sm">
          <div className="flex items-center min-w-max gap-1">
            {STAGES.map((stage, idx) => {
              const isCompleted = idx <= currentIndex;
              const isCurrent = idx === currentIndex;
              const isPast = idx < currentIndex;
              
              let StatusIcon = Circle;
              let iconColor = "text-[#8C9BA8]";
              let textColor = "text-[#5C6B7A]";
              let pillBg = "hover:bg-[#FFF5EA]";

              if (isCompleted) {
                StatusIcon = CheckCircle2;
                iconColor = "text-[#9DB67A]";
                textColor = "text-[#1B3A47] font-semibold";
              }

              if (isCurrent && stage.id !== "result") {
                pillBg = "bg-[#FFE8D6] text-[#F4A573]";
                textColor = "text-[#1B3A47] font-bold";
                iconColor = "text-[#F4A573]";
              }

              // Special handling for result stage
              if (stage.id === "result" && isCompleted) {
                if (currentStatus === "won") {
                  StatusIcon = Trophy;
                  iconColor = "text-[#9DB67A]";
                  pillBg = "bg-[#EAF3DE] text-[#9DB67A]";
                  textColor = "text-[#2D5A27] font-bold";
                } else if (currentStatus === "lost") {
                  StatusIcon = XCircle;
                  iconColor = "text-[#F5867B]";
                  pillBg = "bg-[#FDE8E7] text-[#F5867B]";
                  textColor = "text-[#C23B22] font-bold";
                } else if (currentStatus === "withdrew") {
                  StatusIcon = LogOut;
                  iconColor = "text-[#B0A5D1]";
                  pillBg = "bg-[#F3EBF9] text-[#6E59A8]";
                  textColor = "text-[#503E7B] font-bold";
                }
              }

              return (
                <div key={stage.id} className="flex items-center">
                  <button
                    onClick={() => handleStageClick(stage.id, idx)}
                    disabled={loading !== null}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${pillBg}`}
                  >
                    {loading === stage.id ? (
                      <Loader2 className={`w-3.5 h-3.5 animate-spin ${iconColor}`} />
                    ) : (
                      <StatusIcon className={`w-3.5 h-3.5 ${iconColor}`} />
                    )}
                    <span className={`tracking-wide capitalize ${textColor}`}>
                      {stage.id === "result" && isCompleted && currentStatus !== "submitted"
                        ? currentStatus
                        : stage.label}
                    </span>
                  </button>

                  {idx < STAGES.length - 1 && (
                    <ChevronRight className={`w-3.5 h-3.5 mx-1 ${isPast ? "text-[#F4A573]" : "text-[#D5C2AF]"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Dialog open={resultDialogOpen} onOpenChange={setResultDialogOpen}>
        <DialogContent className="bg-white border-[#F0D5BA] sm:max-w-md rounded-2xl shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-[#1B3A47] font-bold text-lg">Hackathon Result</DialogTitle>
            <DialogDescription className="text-[#5C6B7A]">
              How did the hackathon go? Update your final status.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-3 py-4">
            <button
              onClick={() => setResultType("won")}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border transition-all ${
                resultType === "won"
                  ? "bg-[#EAF3DE] border-[#9DB67A] text-[#2D5A27] shadow-sm font-semibold"
                  : "bg-[#FFF9F3] border-[#F0D5BA] text-[#5C6B7A] hover:border-[#9DB67A]"
              }`}
            >
              <Trophy className="w-6 h-6 text-[#9DB67A]" />
              <span className="font-medium text-sm">Won</span>
            </button>
            <button
              onClick={() => setResultType("lost")}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border transition-all ${
                resultType === "lost"
                  ? "bg-[#FDE8E7] border-[#F5867B] text-[#C23B22] shadow-sm font-semibold"
                  : "bg-[#FFF9F3] border-[#F0D5BA] text-[#5C6B7A] hover:border-[#F5867B]"
              }`}
            >
              <XCircle className="w-6 h-6 text-[#F5867B]" />
              <span className="font-medium text-sm">Lost</span>
            </button>
            <button
              onClick={() => setResultType("withdrew")}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border transition-all ${
                resultType === "withdrew"
                  ? "bg-[#F3EBF9] border-[#B0A5D1] text-[#503E7B] shadow-sm font-semibold"
                  : "bg-[#FFF9F3] border-[#F0D5BA] text-[#5C6B7A] hover:border-[#B0A5D1]"
              }`}
            >
              <LogOut className="w-6 h-6 text-[#B0A5D1]" />
              <span className="font-medium text-sm">Withdrew</span>
            </button>
          </div>

          {resultType === "won" && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="space-y-3"
            >
              <label className="text-sm font-medium text-[#1B3A47]">
                What place did you finish? (Optional)
              </label>
              <Input
                placeholder="e.g. 1st Place, Best UI/UX"
                value={placement}
                onChange={(e) => setPlacement(e.target.value)}
                className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573] focus-visible:border-[#F4A573]"
              />
            </motion.div>
          )}

          <DialogFooter className="mt-4 gap-2">
            <Button
              variant="outline"
              onClick={() => setResultDialogOpen(false)}
              className="border-[#F0D5BA] text-[#5C6B7A] hover:bg-[#FFF5EA] hover:text-[#1B3A47] rounded-full"
            >
              Cancel
            </Button>
            <Button
              onClick={submitResult}
              disabled={!resultType || loading === "result"}
              className="bg-[#F4A573] hover:bg-[#F2945B] text-white font-medium rounded-full shadow-sm hover:shadow"
            >
              {loading === "result" ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Result"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
