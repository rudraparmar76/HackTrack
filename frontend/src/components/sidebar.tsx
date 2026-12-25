"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";
import {
  Compass,
  Radar,
  LayoutGrid,
  PlusCircle,
  Bell,
  Inbox,
  User as UserIcon,
  Settings,
  HelpCircle,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";

interface SidebarProps {
  setIsOpen?: (val: boolean) => void;
  collapsed?: boolean;
  onToggle?: () => void;
}

const navSections = [
  {
    label: "DISCOVER",
    items: [{ href: "/discover", label: "Discover", icon: Compass },
      { href: "/radar", label: "Opportunity Radar", icon: Radar }],
  },
  {
    label: "WORKSPACE",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
      { href: "/hackathon/new", label: "Track New", icon: PlusCircle },
      { href: "/reminders", label: "Reminders", icon: Bell },
      { href: "/notifications", label: "Notifications", icon: Inbox },
    ],
  },
  {
    label: "SOCIAL",
    items: [
      { href: "/profile", label: "My Profile", icon: UserIcon },
    ],
  },
  {
    label: "SETTINGS",
    items: [
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/help", label: "Help", icon: HelpCircle },
    ],
  },
];

export function Sidebar({ setIsOpen, collapsed = false, onToggle }: SidebarProps) {
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const refresh = async () => {
      const { count, error } = await supabase.from("notifications").select("id", { count: "exact", head: true })
        .eq("user_id", user.id).eq("read", false);
      if (active && !error) setUnread(count || 0);
    };
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("hacktrack-notifications", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("hacktrack-notifications", refresh);
    };
  }, [user?.id, pathname, supabase]);

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
    };
    getUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const isActive = (href: string) =>
    pathname === href || (pathname.startsWith(href + "/") && href !== "/");

  return (
    <>
      <nav aria-label="Workspace" className={`ht-nav flex h-full ${collapsed ? "w-[76px]" : "w-60"} flex-col overflow-y-auto overflow-x-hidden bg-[#FFFDFB] border-r border-[#F4A573]/25 py-4 motion-safe:transition-[width] duration-200`}>
        {/* Top Logo Section */}
        <div className={`pb-4 mb-5 border-b border-[#F4A573]/20 flex items-center ${collapsed ? "justify-center" : "pl-5 pr-3 justify-between"}`}>
          {!collapsed && <Link href="/" aria-label="HackTrack home"><Logo size="md" wordmark /></Link>}
          {onToggle && (
            <button type="button" aria-label={toggleLabel} title={toggleLabel}
              aria-expanded={!collapsed} aria-controls="desktop-navigation"
              onClick={onToggle}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[#405763] hover:bg-[#FFEDD5]">
              {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
            </button>
          )}
        </div>

        {/* Nav Sections */}
        <div id={onToggle ? "desktop-navigation" : undefined} className="flex-1 flex flex-col gap-5 px-3 pb-4">
          {navSections.map((section) => (
            <div key={section.label}>
              <div className={collapsed ? "sr-only" : "px-3 pb-2 text-[11px] font-extrabold tracking-wider text-[#785030] uppercase"}>
                {section.label}
              </div>
              <div className="flex flex-col gap-1">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      key={item.label}
                      onClick={() => setIsOpen?.(false)}
                      className={`flex min-h-11 items-center ${collapsed ? "justify-center" : "gap-3 px-3.5"} py-2.5 rounded-pill font-sans text-sm font-semibold transition-colors duration-200 ${
                        active
                          ? "bg-[#193b49] text-white shadow-md"
                          : "text-[#425e69] hover:bg-[#ffeddc] hover:text-[#193b49]"
                      }`}
                    >
                      <item.icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className={collapsed ? "sr-only" : "flex-1 truncate"}>{item.label}</span>
                      {item.href === "/notifications" && unread > 0 && <span className={collapsed ? "sr-only" : "rounded-full bg-[#1b3a47] px-2 py-0.5 text-xs font-bold text-white"}>
                        {unread > 99 ? "99+" : unread}<span className="sr-only"> unread</span>
                      </span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom User Section */}
        {user && (
          <div className="mt-auto pt-4 px-3 border-t border-[#F4A573]/20">
            <div className={collapsed ? "hidden" : "flex items-center gap-3 px-2 mb-3"}>
              <div className="w-9 h-9 rounded-full bg-[#F4A573]/20 border border-[#F4A573]/40 flex items-center justify-center font-bold text-sm text-[#1B3A47] shrink-0">
                {(user.user_metadata?.full_name || user.user_metadata?.name || user.email || "U").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-bold text-[#1B3A47] leading-tight">
                  {user.user_metadata?.full_name || user.user_metadata?.name || "Builder"}
                </p>
                <p className="truncate text-xs text-[#5C6B7A] leading-tight mt-0.5">
                  {user.email}
                </p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              title={collapsed ? "Sign Out" : undefined}
              className="w-full min-h-11 flex items-center justify-center gap-2 py-2 px-3 rounded-pill border border-[#F5867B]/40 text-[#993927] hover:bg-[#F5867B]/10 font-bold text-xs transition-colors"
            >
              <LogOut size={18} aria-hidden="true" />
              <span className={collapsed ? "sr-only" : undefined}>Sign Out</span>
            </button>
          </div>
        )}
      </nav>
    </>
  );
}
