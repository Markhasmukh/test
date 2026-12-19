"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AlertCircle, RefreshCw } from "lucide-react";
import { AdminStoreProvider, useAdminStore } from "@/context/AdminStoreContext";
import { ToastProvider } from "@/components/admin/Toast";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { cn } from "@/lib/utils";

function StoreStatusBanner() {
  const { storeError, storeLoading, refreshAll } = useAdminStore();
  if (!storeError) return null;
  return (
    <div
      role="alert"
      className="mx-4 mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[12.5px] text-red-800 sm:mx-6 lg:mx-8"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
        <span className="truncate font-medium">Backend sync error: {storeError}</span>
      </div>
      <button
        type="button"
        disabled={storeLoading}
        onClick={() => void refreshAll()}
        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-red-300 bg-white px-2.5 text-[11.5px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
      >
        <RefreshCw className={cn("h-3 w-3", storeLoading && "animate-spin")} aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}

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
            <StoreStatusBanner />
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
