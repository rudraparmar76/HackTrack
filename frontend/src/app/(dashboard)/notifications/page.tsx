"use client";

import LoadingState from "@/components/loading-state";
import Link from "next/link";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import { safeWebUrl } from "@/lib/urls";
import { CheckCheck } from "lucide-react";
import { DashboardPage } from "@/components/dashboard-page";
import { EmptyPanel } from "@/components/workspace-ui";
import styles from "@/components/workspace.module.css";
import layout from "@/components/dashboard-page.module.css";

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
  const [failed, setFailed] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadInbox() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw Error();
      const { data, error } = await supabase.from("notifications").select("*")
        .eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    }

    loadInbox().then(items => {
      if (!active) return;
      setNotifications(items);
      setFailed(false);
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [supabase, revision]);

  const markAllRead = async () => {
    setSaving(true);
    setNotice("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw Error();
      const { error } = await supabase.from("notifications").update({ read: true })
        .eq("user_id", user.id).eq("read", false);
      if (error) throw error;
      window.dispatchEvent(new Event("hacktrack-notifications"));
      setNotifications(items => items.map(item => ({ ...item, read: true })));
      setRevision(value => value + 1);
    } catch {
      setNotice("Couldn’t mark notifications as read. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const unread = notifications.filter(n => !n.read);
  const items = unreadOnly ? unread : notifications;
  return (
    <DashboardPage title="Notifications" subtitle="Event updates, reminders and new radar matches."
      action={!loading && !failed && unread.length > 0 && (
        <button className={styles.secondary} onClick={markAllRead} disabled={saving}>
          <CheckCheck size={16} aria-hidden />{saving ? "Updating…" : "Mark all read"}
        </button>
      )}>
      {notice && <p role="alert" className="text-sm text-[#96332b]">{notice}</p>}
      {loading ? <LoadingState label="Loading notifications" /> : failed ? (
        <div className={styles.panel} role="alert">Couldn’t load notifications.{" "}
          <button onClick={() => { setLoading(true); setRevision(value => value + 1); }} className={layout.quietLink}>Retry</button>
        </div>
      ) : (
        <section className={layout.sheet} aria-label="Inbox">
          <div role="group" aria-label="Filter notifications" className={layout.bar}>
            <button aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>All ({notifications.length})</button>
            <button aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Unread ({unread.length})</button>
          </div>
          {!items.length ? (
            <EmptyPanel title={unreadOnly ? "All caught up" : "No notifications yet"}>
              {unreadOnly ? "You have no unread notifications." : "Follow a tracked event or set up Opportunity Radar to receive updates."}
            </EmptyPanel>
          ) : <ul>
            {items.map(n => {
              const radar = safeWebUrl(n.radar_url);
              const changed = n.message.includes(" · Updated ");
              return (
                <li key={n.id} className={layout.message} data-unread={!n.read}>
                  <div className="min-w-0 flex-1">
                    <p className={n.read ? "text-[#506672]" : "font-bold"}>
                      {!n.read && <span className="mr-2 inline-block size-2 rounded-full bg-[#26725a]"><span className="sr-only">Unread </span></span>}
                      {n.message}
                    </p>
                    <time dateTime={n.created_at} className={layout.muted}>{formatDate(n.created_at)}</time>
                  </div>
                  {(radar || n.hackathon_id) && <div className="flex flex-wrap gap-x-4">
                    {radar && <>
                      <a href={radar} target="_blank" rel="noopener noreferrer">Event website</a>
                      <Link href="/radar">View radar</Link>
                    </>}
                    {n.hackathon_id && <Link href={"/hackathon/"+n.hackathon_id+(changed ? "#event-changes" : "")}>
                      {changed ? "Review changes" : "Open event"}
                    </Link>}
                  </div>}
                </li>
              );
            })}
          </ul>}
        </section>
      )}
    </DashboardPage>
  );
}
