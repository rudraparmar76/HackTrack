import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "TBD";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function daysUntil(date: string | Date | null | undefined): number | null {
  if (!date) return null;
  const target = new Date(date).getTime();
  const now = Date.now();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function hoursUntil(date: string | Date | null | undefined): number | null {
  if (!date) return null;
  const target = new Date(date).getTime();
  const now = Date.now();
  return Math.ceil((target - now) / (1000 * 60 * 60));
}

/** Returns countdown CSS class based on urgency */
export function getCountdownClass(date: string | Date | null | undefined): string {
  const hours = hoursUntil(date);
  if (hours === null) return "countdown-normal";
  if (hours <= 24) return "countdown-urgent";
  if (hours <= 168) return "countdown-warning"; // 7 days
  return "countdown-normal";
}

export function getStatusColor(status: string): string {
  switch (status?.toLowerCase()) {
    case "active":
    case "submitted":
      return "bg-[#9DB67A]/20 text-[#1B3A47] border-[#9DB67A]/40";
    case "upcoming":
    case "building":
      return "bg-[#F4A573]/20 text-[#1B3A47] border-[#F4A573]/40";
    case "registered":
      return "bg-[#B0A5D1]/20 text-[#1B3A47] border-[#B0A5D1]/40";
    case "ideating":
      return "bg-[#B0A5D1]/20 text-[#1B3A47] border-[#B0A5D1]/40";
    case "won":
      return "bg-[#F4A573]/20 text-[#1B3A47] border-[#F4A573]/40 shadow-warm-sm";
    case "lost":
      return "bg-[#F5867B]/15 text-[#F5867B] border-[#F5867B]/30";
    case "completed":
    case "archived":
    case "withdrew":
    case "interested":
      return "bg-[#5C6B7A]/15 text-[#5C6B7A] border-[#5C6B7A]/25";
    default:
      return "bg-[#5C6B7A]/15 text-[#5C6B7A] border-[#5C6B7A]/25";
  }
}

export function getPlatformColor(platform: string | null | undefined): string {
  switch (platform?.toLowerCase()) {
    case "devfolio":
      return "bg-[#9DB67A]/20 text-[#1B3A47]";
    case "unstop":
      return "bg-[#F4A573]/20 text-[#1B3A47]";
    case "devpost":
      return "bg-[#B0A5D1]/20 text-[#1B3A47]";
    case "dorahacks":
      return "bg-[#F5867B]/20 text-[#1B3A47]";
    default:
      return "bg-[#5C6B7A]/15 text-[#5C6B7A]";
  }
}

export function getPriorityColor(priority: string): string {
  switch (priority) {
    case "urgent":
      return "bg-[#F5867B]/15 text-[#F5867B] border-[#F5867B]/30";
    case "high":
      return "bg-[#F4A573]/15 text-[#1B3A47] border-[#F4A573]/30";
    case "medium":
      return "bg-[#B0A5D1]/15 text-[#1B3A47] border-[#B0A5D1]/30";
    case "low":
      return "bg-[#9DB67A]/15 text-[#1B3A47] border-[#9DB67A]/30";
    default:
      return "bg-[#5C6B7A]/15 text-[#5C6B7A] border-[#5C6B7A]/25";
  }
}
