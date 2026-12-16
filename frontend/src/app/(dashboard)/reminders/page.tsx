"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";
import { Clock, Bell, Trash2, Plus, Calendar, CheckCircle } from "lucide-react";
import { motion } from "framer-motion";

interface Reminder {
  id: string;
  hackathon_id: string;
  message: string;
  remind_at: string;
  type: string;
  sent: boolean;
  hackathons?: { name: string };
}

export default function RemindersPage() {
  const supabase = createClient();
  const { toast } = useToast();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [hackathons, setHackathons] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newHackathonId, setNewHackathonId] = useState("");
  const [newType, setNewType] = useState("in-app");


  const fetchReminders = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [remRes, hackRes] = await Promise.all([
      supabase.from("reminders").select("*, hackathons(name)").eq("user_id", user.id).order("remind_at"),
      supabase.from("hackathons").select("id, name").eq("user_id", user.id),
    ]);
    setReminders(remRes.data || []);
    setHackathons(hackRes.data || []);
    setLoading(false);
  };


  // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
  useEffect(() => { fetchReminders(); }, []);

  const addReminder = async () => {
    if (!newMessage.trim() || !newDate || !newHackathonId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("reminders").insert({
      hackathon_id: newHackathonId,
      user_id: user.id,
      message: newMessage,
      remind_at: new Date(newDate).toISOString(),
      type: newType,
    });
    if (error) { toast({ title: "Could not save reminder", description: error.message, variant: "destructive" }); return; }
    setNewMessage(""); setNewDate(""); setNewHackathonId(""); setNewType("in-app");
    setShowAdd(false);
    fetchReminders();
    toast({ title: "Reminder created", description: "You will be gently notified when it's time." });
  };

  const deleteReminder = async (id: string) => {
    const { error } = await supabase.from("reminders").delete().eq("id", id);
    if (error) { toast({ title: "Could not delete reminder", variant: "destructive" }); return; }
    fetchReminders();
    toast({ title: "Reminder deleted" });
  };

  const upcoming = reminders.filter((r) => !r.sent && new Date(r.remind_at) > new Date());
  const past = reminders.filter((r) => r.sent || new Date(r.remind_at) <= new Date());

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display">Reminders</h1>
          <p className="text-sm text-[#5C6B7A] mt-1">Only you receive the reminders you create here.</p>
        </div>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button className="gap-2 text-xs font-medium rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-[#1B3A47] shadow-sm px-4 h-9">
              <Plus className="w-4 h-4" /> New Reminder
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-white border-[#F0D5BA] rounded-3xl p-6 sm:p-8 shadow-xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-[#1B3A47]">Create Reminder</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="hackathon" className="text-xs font-semibold text-[#1B3A47]">Hackathon</Label>
                <Select value={newHackathonId} onValueChange={setNewHackathonId}>
                  <SelectTrigger id="hackathon" className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl">
                    <SelectValue placeholder="Select hackathon" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                    {hackathons.map((h) => <SelectItem key={h.id} value={h.id} className="hover:bg-[#FFF5EA] text-[#1B3A47]">{h.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="message" className="text-xs font-semibold text-[#1B3A47]">Message</Label>
                <Input id="message"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="What should we remind you about?"
                  className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#586976] rounded-xl focus-visible:ring-[#F4A573]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="remind-at" className="text-xs font-semibold text-[#1B3A47]">Remind At</Label>
                <Input id="remind-at"
                  type="datetime-local"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl focus-visible:ring-[#F4A573]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="type" className="text-xs font-semibold text-[#1B3A47]">Type</Label>
                <Select value={newType} onValueChange={setNewType}>
                  <SelectTrigger id="type" className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                    <SelectItem value="in-app" className="hover:bg-[#FFF5EA] text-[#1B3A47]">In-App Notification</SelectItem>
                    <SelectItem value="email" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Email</SelectItem>
                    <SelectItem value="both" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Both</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={addReminder}
                className="w-full bg-[#F4A573] hover:bg-[#F2945B] text-[#1B3A47] rounded-full font-medium h-10 mt-2 shadow-sm"
              >
                Create Reminder
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="rounded-2xl bg-white/60 border border-[#F0D5BA] h-20 animate-pulse" />)}
        </div>
      ) : (
        <>
          {upcoming.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#586976] flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#915325]" /> Upcoming ({upcoming.length})
              </h2>
              <div className="space-y-2.5">
                {upcoming.map((r, i) => (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="rounded-2xl p-4 bg-white border border-[#F0D5BA] shadow-sm flex items-center gap-4 hover:border-[#F4A573] transition-all"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#FFE8D6] flex items-center justify-center shrink-0 border border-[#F0D5BA]">
                      <Bell className="w-5 h-5 text-[#915325]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1B3A47]">{r.message}</p>
                      <div className="flex items-center gap-2 text-xs text-[#5C6B7A] mt-0.5">
                        <Calendar className="w-3 h-3 text-[#586976]" />
                        <span>{formatDate(r.remind_at)}</span>
                        {r.hackathons && <span>· {(r.hackathons as any).name}</span>}
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF0E6] text-[#E07A3E] text-[10px] font-medium border border-[#F4A573]/20 capitalize">
                          {r.type}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteReminder(r.id)}
                      className="text-[#586976] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-all p-2 rounded-full"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {past.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#586976] flex items-center gap-2">
                <CheckCircle className="w-3.5 h-3.5 text-[#9DB67A]" /> Completed & Past ({past.length})
              </h2>
              <div className="space-y-2 opacity-75">
                {past.map((r) => (
                  <div key={r.id} className="rounded-2xl p-4 bg-white/70 border border-[#F0D5BA] flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-[#EAF3DE] flex items-center justify-center shrink-0 border border-[#9DB67A]/30">
                      <CheckCircle className="w-5 h-5 text-[#9DB67A]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#5C6B7A] line-through">{r.message}</p>
                      <p className="text-xs text-[#586976]">{formatDate(r.remind_at)}</p>
                    </div>
                    <button
                      onClick={() => deleteReminder(r.id)}
                      className="text-[#586976] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-all p-2 rounded-full"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reminders.length === 0 && (
            <div className="text-center py-20 bg-white rounded-3xl border border-[#F0D5BA] p-8">
              <div className="w-16 h-16 rounded-full bg-[#FFE8D6] flex items-center justify-center mx-auto mb-4 border border-[#F0D5BA]">
                <Bell className="w-8 h-8 text-[#915325]" />
              </div>
              <h3 className="text-lg font-bold text-[#1B3A47] mb-1">No reminders yet</h3>
              <p className="text-sm text-[#5C6B7A] max-w-sm mx-auto">
                Reminders are created automatically when you track a hackathon, or you can add custom ones anytime.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
