import { Outlet, ScrollRestoration, useLocation } from "react-router";

import { UpdatePrompt } from "@/components/UpdatePrompt";
import { OpenMeetingsReminder } from "@/features/attendance/OpenMeetingsReminder";

import { BottomNav } from "./BottomNav";
import { MobileHeader } from "./MobileHeader";
import { Sidebar } from "./Sidebar";
import { SiteFooter } from "./SiteFooter";

export function AppShell() {
  const { pathname } = useLocation();

  return (
    <div className="min-h-dvh bg-bg text-content">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-field focus:bg-bg-elevated focus:px-3 focus:py-2 focus:shadow-card"
      >
        דלג לתוכן
      </a>

      <Sidebar />
      <MobileHeader />

      <div className="md:ms-64">
        <main
          id="main"
          key={pathname}
          className="mx-auto w-full max-w-5xl px-4 pt-4 pb-24 md:px-8 md:pt-8 md:pb-10 motion-safe:animate-[mazcal-page-in_220ms_cubic-bezier(0.32,0.72,0,1)]"
        >
          <OpenMeetingsReminder />
          <Outlet />
        </main>
        <SiteFooter className="mb-20 md:mb-0" />
      </div>

      <BottomNav />
      <UpdatePrompt />
      <ScrollRestoration />
    </div>
  );
}
