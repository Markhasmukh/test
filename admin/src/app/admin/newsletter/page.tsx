"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Download,
  Mail,
  Plus,
  Trash2,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { adminApi } from "@/lib/admin-api";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatCard } from "@/components/admin/StatCard";
import { ChartCard } from "@/components/admin/ChartCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
import { FormField } from "@/components/admin/FormField";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { cn, formatDateTime, formatNumber } from "@/lib/utils";
import type { NewsletterSubscriber } from "@/types/admin";

const SOURCE_LABELS: Record<string, string> = {
  newsletter_banner: "Homepage Banner",
  article_sidebar: "Article Sidebar",
  newsletter_page: "Newsletter Page",
  footer: "Footer Form",
  website: "Website",
};

export default function NewsletterPage() {
  const { subscribers, addSubscriber, toggleSubscriberStatus, deleteSubscriber } =
    useAdminStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newSource, setNewSource] =
    useState<NewsletterSubscriber["source"]>("newsletter_banner");
  const [deleteTarget, setDeleteTarget] = useState<NewsletterSubscriber | null>(null);
  const [growthSeries, setGrowthSeries] = useState<
    Array<{ month: string; newSubscribers: number; total: number }>
  >([]);

  useEffect(() => {
    let active = true;
    adminApi
      .getAnalytics({ range: "30d" })
      .then((res) => {
        if (active) setGrowthSeries(res.newsletterGrowth);
      })
      .catch(() => {
        // Leave chart empty if analytics call fails.
      });
    return () => {
      active = false;
    };
  }, [subscribers.length]);

  const totalCount = subscribers.length;
  const activeCount = subscribers.filter((s) => s.status === "active").length;
  const unsubCount = subscribers.filter((s) => s.status === "unsubscribed").length;
  const activePct = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;
  const unsubPct = totalCount > 0 ? Math.round((unsubCount / totalCount) * 100) : 0;
  const latestMonth = growthSeries[growthSeries.length - 1];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return subscribers.filter((sub) => {
      if (statusFilter !== "all" && sub.status !== statusFilter) return false;
      if (sourceFilter !== "all" && sub.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        sub.email.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q)
      );
    });
  }, [subscribers, query, statusFilter, sourceFilter]);

  function handleExportCsv() {
    const header = "email,name,source,status,subscribed_at\n";
    const rows = filtered
      .map(
        (s) =>
          `"${s.email.replace(/"/g, '""')}","${s.name.replace(/"/g, '""')}","${s.source}","${s.status}","${s.subscribedAt}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "klientyora-newsletter-subscribers.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
      title: "CSV exported",
      description: `Downloaded ${filtered.length} subscriber records.`,
    });
  }

  async function handleAddSubscriber(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail.includes("@") || saving) return;
    setSaving(true);
    try {
      const created = await addSubscriber({
        email: newEmail.trim(),
        name: newName.trim(),
        source: newSource,
      });
      setAddOpen(false);
      setNewName("");
      setNewEmail("");
      showToast({
        title: "Subscriber added",
        description: `${created.email} saved to PostgreSQL.`,
      });
    } catch (error) {
      showToast({
        title: "Could not add subscriber",
        description: error instanceof Error ? error.message : "Request failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const maxGrowth = Math.max(1, ...growthSeries.map((g) => g.total));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reader Distribution"
        eyebrowColor="#D49E35"
        title="Newsletter Subscribers"
        description="Monitor subscriber records, acquisition touchpoints, and status stored in PostgreSQL."
        statsStrip={[
          { label: "Total Readers", value: formatNumber(totalCount), dotColor: "#3D5251" },
          { label: "Active", value: formatNumber(activeCount), dotColor: "#D49E35" },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-4 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1] cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#D49E35]" />
              Add Subscriber
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Subscribers"
          value={formatNumber(totalCount)}
          delta={latestMonth ? `+${latestMonth.newSubscribers} this mo` : "Live DB"}
          deltaTone="positive"
          context="PostgreSQL total"
          icon={Users}
          tone="navy"
          sparkline={growthSeries.length ? growthSeries.map((g) => g.total) : [0, 0]}
        />
        <StatCard
          label="Active Subscribers"
          value={formatNumber(activeCount)}
          delta={`${activePct}%`}
          deltaTone="positive"
          context="Confirmed active"
          icon={UserCheck}
          tone="emerald"
          progressPct={activePct}
        />
        <StatCard
          label="Unsubscribed"
          value={formatNumber(unsubCount)}
          delta={`${unsubPct}%`}
          deltaTone="neutral"
          context="Opted out"
          icon={UserMinus}
          tone="coral"
          progressPct={unsubPct}
        />
        <StatCard
          label={latestMonth ? `New (${latestMonth.month})` : "New This Month"}
          value={`+${latestMonth?.newSubscribers ?? 0}`}
          delta="6-mo trend"
          deltaTone="neutral"
          context="Database sign-ups"
          icon={TrendingUp}
          tone="cobalt"
          sparkline={growthSeries.length ? growthSeries.map((g) => g.newSubscribers) : [0, 0]}
        />
      </div>

      {/* Growth Chart + Recent Subscriptions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartCard
          title="Subscriber Growth Trajectory"
          subtitle="Monthly cumulative newsletter readership from PostgreSQL"
          badge="Live DB"
          accentColor="#D49E35"
          className="lg:col-span-7"
        >
          {growthSeries.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-[13px] text-[#6C7E7C]">
              No newsletter growth history yet.
            </div>
          ) : (
            <>
              <div className="flex h-52 items-end gap-4 border-b border-dashed border-[#CEDCDA] pt-6 pb-1">
                {growthSeries.map((pt, i) => {
                  const pct = pt.total > 0 ? Math.max(10, Math.round((pt.total / maxGrowth) * 100)) : 4;
                  const isLast = i === growthSeries.length - 1;
                  return (
                    <div
                      key={pt.month}
                      className="group flex flex-1 flex-col items-center justify-end h-full"
                    >
                      <span className="mb-1 text-[11px] font-bold text-[#243332] tabular-nums">
                        {formatNumber(pt.total)}
                      </span>
                      <div className="flex w-full max-w-[44px] flex-1 items-end">
                        <div
                          className={cn(
                            "w-full rounded-t-full transition-all group-hover:opacity-90",
                            isLast ? "bg-[#D49E35]" : "bg-[#3D5251]"
                          )}
                          style={{ height: `${pct}%` }}
                          title={`${pt.month}: ${pt.total} total (+${pt.newSubscribers})`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center gap-4">
                {growthSeries.map((pt) => (
                  <div key={pt.month} className="flex-1 text-center">
                    <p className="text-[11px] font-bold text-[#243332]">{pt.month}</p>
                    <p className="text-[10.5px] text-[#BA8726] font-bold">
                      +{pt.newSubscribers}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </ChartCard>

        <section className="lg:col-span-5 rounded-[20px] bg-white p-5 sm:p-6 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          <h2 className="text-[15.5px] font-bold text-[#243332]">
            Recent Sign-Ups
          </h2>
          <p className="text-[12px] text-[#6C7E7C]">
            Latest reader additions in the database
          </p>
          {subscribers.length === 0 ? (
            <p className="mt-8 text-center text-[13px] text-[#6C7E7C]">
              No subscribers recorded yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-dashed divide-[#CEDCDA]">
              {subscribers.slice(0, 5).map((sub) => (
                <li
                  key={sub.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E3ECEB] text-[#3D5251]">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#243332]">
                        {sub.email}
                      </p>
                      <p className="text-[11px] text-[#6C7E7C]">
                        {SOURCE_LABELS[sub.source] ?? sub.source} · {formatDateTime(sub.subscribedAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={
                      sub.status === "active" ? "active_sub" : "unsubscribed"
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Subscriber Directory */}
      <section className="rounded-[20px] bg-white overflow-hidden shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-dashed border-[#CEDCDA] p-4">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search subscriber email or name..."
            className="w-full sm:w-72"
          />
          <FilterDropdown
            ariaLabel="Filter by subscriber status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "all", label: "All Statuses" },
              { value: "active", label: "Active" },
              { value: "unsubscribed", label: "Unsubscribed" },
            ]}
          />
          <FilterDropdown
            ariaLabel="Filter by acquisition source"
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[
              { value: "all", label: "All Sources" },
              { value: "newsletter_banner", label: "Homepage Banner" },
              { value: "article_sidebar", label: "Article Sidebar" },
              { value: "newsletter_page", label: "Newsletter Page" },
              { value: "footer", label: "Footer Form" },
            ]}
          />
          <span className="ml-auto rounded-full bg-[#E3ECEB] px-3 py-1 text-[12px] font-bold text-[#3D5251] tabular-nums">
            {filtered.length} records
          </span>
        </div>

        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                <th className="px-5 py-3.5">Subscriber Email</th>
                <th className="px-5 py-3.5">Name</th>
                <th className="px-5 py-3.5">Source</th>
                <th className="px-5 py-3.5">Subscribed Date</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#CEDCDA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-[13px] text-[#6C7E7C]">
                    No subscribers match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#F5F9F8]">
                    <td className="px-5 py-3.5 font-mono text-[12.5px] font-semibold text-[#243332]">
                      {sub.email}
                    </td>
                    <td className="px-5 py-3.5 text-[13px] font-medium text-[#243332]">
                      {sub.name || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-[#6C7E7C]">
                      {SOURCE_LABELS[sub.source] ?? sub.source}
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-[#6C7E7C] tabular-nums">
                      {formatDateTime(sub.subscribedAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge
                        status={
                          sub.status === "active" ? "active_sub" : "unsubscribed"
                        }
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void toggleSubscriberStatus(sub.id)
                              .then((updated) => {
                                showToast({
                                  title: "Subscriber status updated",
                                  description: `${updated.email} is now ${updated.status}.`,
                                  variant: "info",
                                });
                              })
                              .catch((error) => {
                                showToast({
                                  title: "Could not update subscriber",
                                  description: error instanceof Error ? error.message : "Request failed.",
                                  variant: "error",
                                });
                              });
                          }}
                          className="rounded-full bg-[#E3ECEB] px-3.5 py-1 text-[11.5px] font-bold text-[#3D5251] hover:bg-[#D49E35] hover:text-white transition-colors cursor-pointer"
                        >
                          {sub.status === "active" ? "Unsubscribe" : "Reactivate"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${sub.email}`}
                          onClick={() => setDeleteTarget(sub)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#E3ECEB] text-[#566A68] hover:bg-[#FBECE9] hover:text-[#C95D4E] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {addOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#243332]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setAddOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add Subscriber"
        >
          <div
            className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-dashed border-[#CEDCDA] pb-3">
              <h2 className="text-[16px] font-bold text-[#243332]">
                Add Subscriber
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubscriber} className="mt-4 space-y-3.5">
              <FormField label="Email Address" htmlFor="sub-email" required>
                <input
                  id="sub-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="reader@company.com"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <FormField label="Reader Name" htmlFor="sub-name">
                <input
                  id="sub-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <FormField label="Source" htmlFor="sub-src">
                <select
                  id="sub-src"
                  value={newSource}
                  onChange={(e) =>
                    setNewSource(e.target.value as NewsletterSubscriber["source"])
                  }
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] font-semibold text-[#243332] focus:outline-none"
                >
                  <option value="newsletter_banner">Homepage Banner</option>
                  <option value="article_sidebar">Article Sidebar</option>
                  <option value="newsletter_page">Newsletter Page</option>
                  <option value="footer">Footer Form</option>
                </select>
              </FormField>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-full bg-[#D49E35] px-5 text-[12.5px] font-bold text-white hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Saving..." : "Add Subscriber"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          void deleteSubscriber(target.id)
            .then(() => {
              showToast({
                title: "Subscriber deleted",
                description: `Removed ${target.email} from PostgreSQL.`,
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not delete subscriber",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Delete subscriber?"
        description="Permanently removes this subscriber record from PostgreSQL."
        confirmLabel="Delete Subscriber"
        variant="danger"
      />
    </div>
  );
}
