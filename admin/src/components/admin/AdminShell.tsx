"use client";

import { useState, type ReactNode } from "react";
import { AdminStoreProvider } from "@/context/AdminStoreContext";
import { ToastProvider } from "@/components/admin/Toast";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminHeader } from "@/components/admin/AdminHeader";

export function AdminShell({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <ToastProvider>
      <AdminStoreProvider>
        <div className="flex min-h-screen bg-canvas text-ink">
          <AdminSidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <AdminHeader onOpenMobileNav={() => setMobileMenuOpen(true)} />
            <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1480px] w-full mx-auto">
              {children}
            </main>
          </div>
        </div>
      </AdminStoreProvider>
    </ToastProvider>
  );
}
