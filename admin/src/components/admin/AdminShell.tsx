"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AdminStoreProvider } from "@/context/AdminStoreContext";
import { ToastProvider } from "@/components/admin/Toast";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { cn } from "@/lib/utils";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isArticleWorkspace =
    pathname === "/admin/articles/new" ||
    /^\/admin\/articles\/[^/]+\/edit$/.test(pathname);

  return (
    <ToastProvider>
      <AdminStoreProvider>
        <div className="flex min-h-screen bg-[#E4ECEB] text-ink">
          <AdminSidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <AdminHeader onOpenMobileNav={() => setMobileMenuOpen(true)} />
            <main
              className={cn(
                "flex-1 w-full pt-1 pb-8",
                isArticleWorkspace
                  ? "px-3 sm:px-4 lg:px-4 max-w-none"
                  : "px-4 sm:px-6 lg:px-8 max-w-[1440px] mx-auto"
              )}
            >
              {children}
            </main>
          </div>
        </div>
      </AdminStoreProvider>
    </ToastProvider>
  );
}
