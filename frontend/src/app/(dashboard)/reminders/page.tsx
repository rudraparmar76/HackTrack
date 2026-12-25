"use client";

import LoadingState from "@/components/loading-state";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Plus, Trash2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DashboardPage } from "@/components/dashboard-page";
import { EmptyPanel } from "@/components/workspace-ui";
import { useToast } from "@/hooks/use-toast";
import styles from "@/components/workspace.module.css";
import layout from "@/components/dashboard-page.module.css";

const channels = { "in-app": "In-app only", email: "Email", both: "Email + in-app" };
interface Reminder {
  id: string;
  message: string;
  remind_at: string;
  type: keyof typeof channels;
  sent: boolean;
  automation_kind?: string | null;
  hackathons?: { name: string } | null;
}

function isFuture(date: Date) {
  return date.getTime() > Date.now();
}

export default function RemindersPage() {
  const supabase = createClient();
  const { toast } = useToast();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [events, setEvents] = useState<{ id: string; name: string }[]>([]);
  const [now, setNow] = useState(0);
  const [failed, setFailed] = useState(false);
  const [past, setPast] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [channel, setChannel] = useState("in-app");

  const refresh = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setFailed(true);
    const [list, hacks] = await Promise.all([
      supabase.from("reminders").select("id,message,remind_at,type,sent,automation_kind,hackathons(name)").eq("user_id", user.id).order("remind_at"),
      supabase.from("hackathons").select("id,name").eq("user_id", user.id).order("name"),
    ]);
    if (list.error || hacks.error) return setFailed(true);
    setReminders(list.data as unknown as Reminder[]);
    setEvents(hacks.data);
    setEmail(user.email || "");
    setNow(Date.now());
    setFailed(false);
  }, [supabase]);

  useEffect(() => {
    const sync = () => { if (!document.hidden) void refresh(); };
    sync();
    document.addEventListener("visibilitychange", sync);
    const timer = window.setInterval(sync, 60000);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function save(form: FormData) {
    const date = new Date(String(form.get("time")));
    const message = String(form.get("message")).trim();
    if (!message || !isFuture(date)) {
      toast({ title: "Enter a message and choose a future time.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error();
      const { error } = await supabase.from("reminders").insert({
        hackathon_id: form.get("event"), message, user_id: user.id,
        remind_at: date.toISOString(), type: channel,
      });
      if (error) throw error;
      setOpen(false);
      setPast(false);
      toast({ title: "Reminder scheduled", description: format.format(date) });
      await refresh();
    } catch {
      toast({ title: "Could not save the reminder. Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: Reminder) {
    if (!window.confirm(`Delete “${item.message}”?`)) return;
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error();
      const { error } = await supabase.from("reminders").delete().eq("id", item.id).eq("user_id", user.id);
      if (error) throw error;
      setReminders(list => list.filter(r => r.id !== item.id));
      toast({ title: "Reminder deleted" });
    } catch {
      toast({ title: "Could not delete the reminder.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const format = new Intl.DateTimeFormat(undefined, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  });
  const zone = format.resolvedOptions().timeZone;
  const pending = reminders.filter(r => !r.sent);
  const history = reminders.filter(r => r.sent).reverse();

  const add = (
    <Dialog open={open} onOpenChange={value => { if (value) setChannel("in-app"); setOpen(value); }}>
      <DialogTrigger asChild><button className={styles.primary}><Plus size={18} />New reminder</button></DialogTrigger>
      <DialogContent aria-describedby={undefined} className={`${styles.panel} ${styles.dialog}`}>
        <DialogHeader><DialogTitle>New reminder</DialogTitle></DialogHeader>
        <form className={styles.form} onSubmit={e => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
          <label><span id="reminder-event">Hackathon</span>
            <select aria-labelledby="reminder-event" name="event" className={styles.field} required defaultValue="">
              <option value="" disabled>Choose a hackathon</option>
              {events.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </label>
          <label>Message<input name="message" className={styles.field} required placeholder="Submit the demo video" /></label>
          <label>Date and time ({zone})<input className={styles.field} required type="datetime-local" name="time" /></label>
          <label>Delivery
            <select className={styles.field} value={channel} onChange={e => setChannel(e.target.value)}>
              {Object.entries(channels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <p className="text-sm text-[#526672]" aria-live="polite">
            {channel === "in-app" ? "You’ll see this in HackTrack only." : `Email will go to ${email} on the next check after your chosen time.`}
          </p>
          <button disabled={busy} className={styles.primary}>{busy ? "Scheduling…" : "Schedule reminder"}</button>
        </form>
      </DialogContent>
    </Dialog>
  );

  function rows(items: Reminder[]) {
    return (
      <ul className="divide-y divide-[#ede5dc] px-4 sm:px-6">
        {items.map(item => {
          const due = Date.parse(item.remind_at) <= now;
          return (
            <li key={item.id} className="flex items-start gap-3 py-4">
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <h3 className="font-semibold">{item.message}</h3>
                <div className="flex flex-wrap items-center gap-2 text-sm text-[#526672]">
                  <time dateTime={item.remind_at} className="font-medium">{format.format(new Date(item.remind_at))}</time>
                  {item.hackathons && <span>· {item.hackathons.name}</span>}
                  {item.automation_kind && <span className="font-bold text-[#236448]">· Automatic</span>}
                </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`${styles.tag} bg-[#edf3f6] text-[#305568]`}>
                    {item.type === "in-app" ? <Bell size={14} /> : <Mail size={14} />}{channels[item.type]}
                  </span>
                  <span className={`${styles.tag} ${item.sent ? "bg-[#e5f2ea] text-[#24614e]" : "bg-[#fff0df] text-[#834119]"}`}>
                    {item.sent ? "Processed" : due ? "Awaiting processing" : "Scheduled"}
                  </span>
                </div>
              </div>
              <button aria-label={`Delete reminder: ${item.message}`} className={`${styles.action} ${styles.danger}`} disabled={busy} onClick={() => remove(item)}><Trash2 size={18} /></button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <DashboardPage title="Reminders" subtitle="Personal alerts for deadlines and team check-ins. Checked every 15 minutes."
      action={now && !failed ? events.length ? add : <Link href="/hackathon/new" className={styles.primary}>Track a hackathon</Link> : null}>
      {failed ? <div role="alert" className={styles.panel}>Couldn’t load reminders. <button onClick={refresh} className={styles.secondary}>Retry</button></div>
        : !now ? <LoadingState label="Loading reminders" /> : <>
          <section className={layout.sheet} aria-label="Reminder schedule">
            <div className={layout.bar} role="group" aria-label="Filter reminders">
              <button aria-pressed={!past} onClick={() => setPast(false)}>Upcoming ({pending.length})</button>
              <button aria-pressed={past} onClick={() => setPast(true)}>History ({history.length})</button>
              <span>{zone}</span>
            </div>
            {past ? history.length ? <>
              <p className="px-4 py-3 text-sm text-[#506672] sm:px-6">Processed reminders have run. Email delivery to your inbox is unconfirmed.</p>
              {rows(history)}
            </> : <EmptyPanel title="No reminder history">Processed reminders will appear here.</EmptyPanel>
            : pending.length ? rows(pending) : <EmptyPanel title="No upcoming reminders">
              {events.length ? "Choose New reminder to schedule a deadline or a team check-in." : "Track a hackathon first to schedule a reminder."}
            </EmptyPanel>}
          </section>
        </>}
    </DashboardPage>
  );
}
