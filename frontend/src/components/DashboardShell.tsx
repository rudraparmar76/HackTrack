"use client";

import { Sidebar } from "@/components/sidebar";
import { useState, useSyncExternalStore } from "react";
import { Menu } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import Logo from "@/components/Logo";

const preference = "hacktrack.sidebar";
let memoryPreference: boolean | undefined;

function readPreference() {
  if (memoryPreference !== undefined) return memoryPreference;
  try {
    return localStorage.getItem(preference) === "collapsed";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(preference, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(preference, onChange);
  };
}

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const collapsed = useSyncExternalStore(subscribe, readPreference, () => false);

  function toggleSidebar() {
    try {
      localStorage.setItem(preference, collapsed ? "expanded" : "collapsed");
      memoryPreference = undefined;
    } catch {
      memoryPreference = !collapsed;
    }
    window.dispatchEvent(new Event(preference));
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#FFEDD5] text-[#1B3A47]">
      <a href="#workspace-content" className="skip-link">Skip to workspace</a>
      {/* Mobile Topbar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 border-b z-40 flex items-center justify-between px-4 bg-white/90 backdrop-blur-md border-[#F4A573]/25 shadow-warm-sm">
        <div className="flex items-center gap-2.5">
          <Logo size="sm" />
        </div>
        <Dialog open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <DialogTrigger asChild>
            <button aria-label="Open workspace navigation" className="p-3"><Menu /></button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="left-0 top-0 h-dvh w-60 translate-x-0 translate-y-0 gap-0 border-0 p-0">
            <DialogTitle className="sr-only">Workspace navigation</DialogTitle>
            <Sidebar setIsOpen={setSidebarOpen} />
          </DialogContent>
        </Dialog>
      </div>
      <div className="hidden md:block shrink-0">
        <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />
      </div>

      <main tabIndex={-1} id="workspace-content" className="min-w-0 flex-1 overflow-y-auto pt-16 md:pt-0 bg-[#FFEDD5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
