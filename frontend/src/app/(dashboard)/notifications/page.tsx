"use client";

import LoadingState from "@/components/loading-state";
import Link from "next/link";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { safeWebUrl } from "@/lib/urls";
import { Bell, CheckCheck } from "lucide-react";
import { motion } from "framer-motion";

interface Notification {
  id: string;
  message: string;
  read: boolean;
  hackathon_id: string | null;
  radar_url?: string | null;
  created_at: string;
}

export default function NotificationsPage() {
  const supabase = createClient();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);


  const fetchNotifications = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    setNotifications(data || []);
    setLoading(false);
  };


  // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
  useEffect(() => { fetchNotifications(); }, []);

  const markAllRead = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
    window.dispatchEvent(new Event("hacktrack-notifications"));
    fetchNotifications();
  };

  const unread = notifications.filter((n) => !n.read);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display">Notifications</h1>
          <p className="text-sm text-[#5C6B7A] mt-1 font-medium">
            {unread.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[#F4A573]">
                <span className="w-2 h-2 rounded-full bg-[#F4A573]"></span>
                {unread.length} unread {unread.length === 1 ? "notification" : "notifications"}
              </span>
            ) : (
              "All caught up!"
            )}
          </p>
        </div>
        {unread.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={markAllRead}
            className="gap-2 text-xs rounded-full border-[#F0D5BA] text-[#5C6B7A] hover:bg-[#FFF5EA] hover:text-[#1B3A47]"
          >
            <CheckCheck className="w-4 h-4 text-[#9DB67A]" /> Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading notifications" />
      ) : notifications.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-[#F0D5BA] p-8">
          <div className="w-16 h-16 rounded-full bg-[#FFE8D6] flex items-center justify-center mx-auto mb-4 border border-[#F0D5BA]">
            <Bell className="w-8 h-8 text-[#F4A573]" />
          </div>
          <h3 className="text-lg font-bold text-[#1B3A47] mb-1">No notifications yet</h3>
          <p className="text-sm text-[#5C6B7A]">You&apos;re completely up to date. Take a breath and relax!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n, i) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className={`rounded-2xl p-4 flex items-center gap-3 border transition-all ${
                !n.read 
                  ? "bg-white border-[#F4A573] shadow-sm" 
                  : "bg-white/70 border-[#F0D5BA] opacity-80"
              }`}
            >
              <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${!n.read ? "bg-[#F4A573]" : "bg-[#D5C2AF]"}`} />
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p className={`text-sm ${!n.read ? "text-[#1B3A47] font-semibold" : "text-[#5C6B7A]"}`}>
                  {n.message}
                </p>
                <p className="text-xs text-[#8C9BA8] mt-0.5">{formatDate(n.created_at)}</p>
                {n.radar_url && safeWebUrl(n.radar_url) && <div className="flex flex-wrap gap-x-5 text-sm font-bold text-[#834119] underline">
                  <a className="inline-flex min-h-11 items-center" href={safeWebUrl(n.radar_url)} target="_blank" rel="noopener noreferrer">Event website</a>
                  <Link className="inline-flex min-h-11 items-center" href="/radar">View radar</Link>
                </div>}
                {n.hackathon_id && <Link className="inline-flex min-h-10 items-center text-sm font-bold text-[#834119] underline" href={"/hackathon/"+n.hackathon_id+(n.message.includes(" · Updated ")?"#event-changes":"")}>
                  {n.message.includes(" · Updated ")?"Review changes":"Open event"}
                </Link>}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
