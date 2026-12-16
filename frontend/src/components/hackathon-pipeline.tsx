"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  Trophy,
  XCircle,
  LogOut,
  Loader2
} from "lucide-react";
import styles from "./workspace.module.css";
import { stages, stageIndex } from "@/lib/event-stages";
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

export function HackathonPipeline({ currentStatus, onUpdate }: HackathonPipelineProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [placement, setPlacement] = useState("");
  const [resultType, setResultType] = useState<"won" | "lost" | "withdrew" | null>(null);

  const currentIndex = stageIndex(currentStatus);

  const handleStageClick = async (stageId: string) => {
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
    <>
      <div role="group" aria-label="Hackathon stage" className={`${styles.stages} gap-1 border-t border-[#eee4db] p-2 sm:px-4`}>
        {stages.map((stage, idx) => {
          const isCompleted = idx <= currentIndex;
          const isCurrent = idx === currentIndex;

          let StatusIcon = Circle;
          let iconColor = "text-[#667987]";
          let textColor = "text-[#5C6B7A]";
          let pillBg = "hover:bg-[#FFF5EA]";

          if (isCompleted) {
            StatusIcon = CheckCircle2;
            iconColor = "text-[#336838]";
            textColor = "text-[#1B3A47] font-semibold";
          }

          if (isCurrent && stage.id !== "result") {
            pillBg = "bg-[#ffebda]";
            textColor = "text-[#1B3A47] font-bold";
            iconColor = "text-[#a34b19]";
          }

          // Special handling for result stage
          if (stage.id === "result" && isCompleted) {
            if (currentStatus === "won") {
              StatusIcon = Trophy;
              iconColor = "text-[#336838]";
              pillBg = "bg-[#EAF3DE] text-[#336838]";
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
            <button key={stage.id} aria-pressed={isCurrent}
              onClick={() => handleStageClick(stage.id)}
              disabled={loading !== null}
              className={`flex items-center justify-center min-h-11 gap-2 px-1 py-2 rounded-xl text-[13px] font-medium transition-colors ${pillBg}`}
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
          );
        })}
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
              <Trophy className="w-6 h-6 text-[#336838]" />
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
                className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#667987] rounded-xl focus-visible:ring-[#F4A573] focus-visible:border-[#F4A573]"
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
    </>
  );
}
