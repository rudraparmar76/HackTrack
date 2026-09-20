"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";
import {
  Compass,
  LayoutGrid,
  PlusCircle,
  Bell,
  User as UserIcon,
  Settings,
  HelpCircle,
  LogOut,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";

interface SidebarProps {
  isOpen?: boolean;
  setIsOpen?: (val: boolean) => void;
}

const navSections = [
  {
    label: "DISCOVER",
    items: [{ href: "/discover", label: "Discover", icon: Compass }],
  },
  {
    label: "WORKSPACE",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
      { href: "/hackathon/new", label: "Track New", icon: PlusCircle },
      { href: "/reminders", label: "Reminders", icon: Bell },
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

export function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("username")
          .eq("id", user.id)
          .single();
        if (profile) {
          setUsername(profile.username);
        }
      }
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
      <div className="hidden md:block w-[240px] shrink-0 h-screen" />
      <aside
        className={`fixed left-0 top-0 h-screen w-[240px] flex flex-col z-50 transition-transform duration-300 ease-in-out md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } bg-[#FFFDFB] border-r border-[#F4A573]/25 py-5 overflow-y-auto shadow-warm-sm select-none`}
      >
        {/* Top Logo Section */}
        <div className="px-5 pb-5 mb-5 border-b border-[#F4A573]/20 flex items-center justify-between">
          <Logo size="sm" showText={true} />
        </div>

        {/* Nav Sections */}
        <div className="flex-1 flex flex-col gap-6 px-3">
          {navSections.map((section) => (
            <div key={section.label}>
              <div className="px-3 pb-2 text-[11px] font-extrabold tracking-wider text-[#F4A573] uppercase">
                {section.label}
              </div>
              <div className="flex flex-col gap-1">
                {section.items.map((item) => {
                  let resolvedHref = item.href;
                  if (item.label === "My Profile" && username) {
                    resolvedHref = `/u/${username}`;
                  }

                  const active = isActive(resolvedHref);
                  return (
                    <Link
                      href={resolvedHref}
                      key={item.label}
                      onClick={() => setIsOpen?.(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-pill font-sans text-sm font-semibold transition-all duration-200 ${
                        active
                          ? "bg-[#F4A573] text-white shadow-warm"
                          : "text-[#5C6B7A] hover:bg-[#F4A573]/15 hover:text-[#1B3A47]"
                      }`}
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1 truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom User Section */}
        {user && (
          <div className="mt-auto pt-4 px-4 border-t border-[#F4A573]/20">
            <div className="flex items-center gap-3 px-2 mb-3">
              <div className="w-9 h-9 rounded-full bg-[#F4A573]/20 border border-[#F4A573]/40 flex items-center justify-center font-bold text-sm text-[#1B3A47] shrink-0">
                {(user.user_metadata?.name || user.email || "U").charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-bold text-[#1B3A47] leading-tight">
                  {user.user_metadata?.name || "Builder"}
                </p>
                <p className="truncate text-xs text-[#5C6B7A] leading-tight mt-0.5">
                  {user.email}
                </p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-pill border border-[#F5867B]/40 text-[#F5867B] hover:bg-[#F5867B]/10 font-bold text-xs transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
