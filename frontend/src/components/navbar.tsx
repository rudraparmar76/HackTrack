"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Logo from "@/components/Logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard,
  Bell,
  Clock,
  Settings,
  LogOut,
  Plus,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      if (user) {
        const { count } = await supabase
          .from("notifications")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("read", false);
        setUnreadCount(count || 0);
      }
    };
    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/reminders", label: "Reminders", icon: Clock },
  ];

  const isActive = (href: string) => pathname === href;

  return (
    <nav className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-[#F4A573]/25 shadow-warm-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2">
            <Logo size="sm" showText />
          </Link>

          {/* Nav Links */}
          {user && (
            <div className="hidden md:flex items-center gap-2">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-2 px-4 py-2 rounded-pill text-sm font-semibold transition-all ${
                    isActive(link.href)
                      ? "bg-[#F4A573] text-white shadow-warm"
                      : "text-[#5C6B7A] hover:text-[#1B3A47] hover:bg-[#F4A573]/15"
                  }`}
                >
                  <link.icon className="w-4 h-4" />
                  {link.label}
                </Link>
              ))}
            </div>
          )}

          {/* Right Side */}
          {user ? (
            <div className="flex items-center gap-3">
              <Link href="/hackathon/new">
                <Button size="sm" className="gap-2 rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-white shadow-warm">
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Add Hackathon</span>
                </Button>
              </Link>

              {/* Notification Bell */}
              <Link
                href="/notifications"
                className="relative p-2.5 rounded-full text-[#5C6B7A] hover:text-[#1B3A47] hover:bg-[#F4A573]/15 transition-all"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 w-5 h-5 bg-[#F5867B] rounded-full text-[10px] font-bold flex items-center justify-center text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>

              {/* User Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-[#F4A573]/50 transition-all">
                    <Avatar className="w-8 h-8 border border-[#F4A573]/30">
                      <AvatarImage src={user.user_metadata?.avatar_url} />
                      <AvatarFallback className="bg-[#F4A573]/20 text-[#1B3A47] font-bold text-xs">
                        {(user.user_metadata?.name || user.email || "U").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-2xl bg-white border border-[#F4A573]/30 shadow-warm p-2">
                  <div className="px-3 py-2">
                    <p className="text-sm font-bold text-[#1B3A47]">{user.user_metadata?.name || "Builder"}</p>
                    <p className="text-xs text-[#5C6B7A] truncate">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator className="bg-[#F4A573]/15 my-1" />
                  <DropdownMenuItem onClick={() => router.push("/settings")} className="rounded-xl font-medium text-sm text-[#1B3A47] hover:bg-[#F4A573]/15 cursor-pointer">
                    <Settings className="w-4 h-4 mr-2 text-[#F4A573]" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-[#F4A573]/15 my-1" />
                  <DropdownMenuItem onClick={handleSignOut} className="rounded-xl font-medium text-sm text-[#F5867B] hover:bg-[#F5867B]/15 cursor-pointer">
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <Link href="/login">
              <Button className="rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-white shadow-warm">
                Get Started
              </Button>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
