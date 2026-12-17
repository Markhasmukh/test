"use client";

import { useMemo, useState } from "react";
import {
  Download,
  Mail,
  Plus,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { NEWSLETTER_GROWTH } from "@/data/admin/analytics";
import { useToast } from "@/components/admin/Toast";
import { StatCard } from "@/components/admin/StatCard";
import { ChartCard } from "@/components/admin/ChartCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { SearchInput } from "@/components/admin/SearchInput";
import { FilterDropdown } from "@/components/admin/FilterDropdown";
import { FormField } from "@/components/admin/FormField";
import { formatDateTime, formatNumber } from "@/lib/utils";
import type { NewsletterSubscriber } from "@/types/admin";

const SOURCE_LABELS: Record<NewsletterSubscriber["source"], string> = {
  newsletter_banner: "Homepage Banner",
  article_sidebar: "Article Sidebar",
  newsletter_page: "Newsletter Page",
  footer: "Footer Form",
};

export default function NewsletterPage() {
  const { subscribers, addSubscriber, toggleSubscriberStatus } =
    useAdminStore();
  const { showToast } = useToast();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newSource, setNewSource] =
    useState<NewsletterSubscriber["source"]>("newsletter_banner");

  const activeSampleCount = subscribers.filter(
    (s) => s.status === "active"
  ).length;
  const unsubSampleCount = subscribers.filter(
    (s) => s.status === "unsubscribed"
  ).length;

  // Consistent demo base + live sample additions
  const totalDisplayed = 4872 + subscribers.length;
  const activeDisplayed = 4610 + activeSampleCount;
  const unsubDisplayed = 262 + unsubSampleCount;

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
          `"${s.email}","${s.name.replace(/"/g, '""')}","${s.source}","${s.status}","${s.subscribedAt}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "klientyora-newsletter-demo-subscribers.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
      title: "Demo CSV exported",
      description: `Downloaded ${filtered.length} subscriber records.`,
    });
  }

  function handleAddSubscriber(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail.includes("@")) return;
    addSubscriber({ email: newEmail, name: newName, source: newSource });
    setAddOpen(false);
    setNewName("");
    setNewEmail("");
    showToast({
      title: "Subscriber added (Demo)",
      description: `${newEmail} added to local subscriber table.`,
    });
  }

  const maxGrowth = Math.max(...NEWSLETTER_GROWTH.map((g) => g.total));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Newsletter Subscribers
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Monitor audience growth, acquisition channels, and subscriber status (frontend demonstration data).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-cobalt" />
            Add Demo Subscriber
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Subscribers"
          value={formatNumber(totalDisplayed)}
          delta="+13.4% MoM"
          deltaTone="positive"
          context="Demo baseline"
          icon={Users}
          accentColor="#315BFF"
          variant="accent-bar"
          sparkline={NEWSLETTER_GROWTH.map((g) => g.total)}
        />
        <StatCard
          label="Active Subscribers"
          value={formatNumber(activeDisplayed)}
          delta={`${Math.round((activeDisplayed / totalDisplayed) * 100)}%`}
          deltaTone="positive"
          context="Confirmed active"
          icon={UserCheck}
          accentColor="#16A36A"
          variant="clean-spark"
        />
        <StatCard
          label="Unsubscribed"
          value={formatNumber(unsubDisplayed)}
          delta="5.3% historical"
          deltaTone="neutral"
          context="Opted out"
          icon={UserMinus}
          accentColor="#F07868"
          variant="accent-bar"
        />
        <StatCard
          label="Net Additions (Dec)"
          value="+580"
          delta="+5.5% vs Nov"
          deltaTone="positive"
          context="Demo forecast"
          icon={TrendingUp}
          accentColor="#12A594"
          variant="tinted"
        />
      </div>

      {/* Growth Chart + Recent Subscriptions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartCard
          title="Subscriber Growth Trajectory"
          subtitle="Monthly cumulative newsletter readership (demo dataset)"
          badge="Demo Data"
          className="lg:col-span-7"
        >
          <div className="flex h-52 items-end gap-4 border-b border-border pt-6 pb-1">
            {NEWSLETTER_GROWTH.map((pt) => {
              const pct = Math.max(14, Math.round((pt.total / maxGrowth) * 100));
              return (
                <div
                  key={pt.month}
                  className="group flex flex-1 flex-col items-center justify-end h-full"
                >
                  <span className="mb-1 text-[11px] font-bold text-ink tabular-nums">
                    {formatNumber(pt.total)}
                  </span>
                  <div className="flex w-full max-w-[44px] flex-1 items-end">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-cobalt to-cyan transition-all group-hover:opacity-90"
                      style={{ height: `${pct}%` }}
                      title={`${pt.month}: ${pt.total} total (+${pt.added})`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-4">
            {NEWSLETTER_GROWTH.map((pt) => (
              <div key={pt.month} className="flex-1 text-center">
                <p className="text-[11.5px] font-semibold text-ink">{pt.month}</p>
                <p className="text-[10.5px] text-success font-semibold">
                  +{pt.added}
                </p>
              </div>
            ))}
          </div>
        </ChartCard>

        <section className="lg:col-span-5 rounded-2xl border border-border bg-white p-5">
          <h2 className="text-[15.5px] font-bold text-ink">
            Recent Sign-Ups
          </h2>
          <p className="text-[12px] text-muted">
            Latest reader additions across site touchpoints
          </p>
          <ul className="mt-4 space-y-2.5">
            {subscribers.slice(0, 5).map((sub) => (
              <li
                key={sub.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas/50 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cobalt-soft text-cobalt">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {sub.email}
                    </p>
                    <p className="text-[11px] text-muted">
                      {SOURCE_LABELS[sub.source]} · {formatDateTime(sub.subscribedAt)}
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
        </section>
      </div>

      {/* Subscriber Directory */}
      <section className="rounded-2xl border border-border bg-white overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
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
          <span className="ml-auto text-[12px] font-semibold text-muted tabular-nums">
            {filtered.length} sample records
          </span>
        </div>

        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-canvas/75 text-[11px] font-bold uppercase tracking-wider text-muted">
                <th className="px-4 py-3">Subscriber Email</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Subscribed Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {filtered.map((sub) => (
                <tr key={sub.id} className="hover:bg-cobalt-soft/20">
                  <td className="px-4 py-3 font-mono text-[12.5px] font-semibold text-ink">
                    {sub.email}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-ink">{sub.name}</td>
                  <td className="px-4 py-3 text-[12px] text-muted">
                    {SOURCE_LABELS[sub.source]}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-muted tabular-nums">
                    {formatDateTime(sub.subscribedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={
                        sub.status === "active" ? "active_sub" : "unsubscribed"
                      }
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        toggleSubscriberStatus(sub.id);
                        showToast({
                          title: "Subscriber status updated (Demo)",
                          description: `${sub.email} toggled.`,
                          variant: "info",
                        });
                      }}
                      className="rounded-lg border border-border bg-white px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-slate-50 cursor-pointer"
                    >
                      {sub.status === "active" ? "Unsubscribe" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {addOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setAddOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add Demo Subscriber"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                Add Subscriber (Demo)
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded p-1 text-muted hover:bg-slate-100 cursor-pointer"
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
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Reader Name" htmlFor="sub-name">
                <input
                  id="sub-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Source" htmlFor="sub-src">
                <select
                  id="sub-src"
                  value={newSource}
                  onChange={(e) =>
                    setNewSource(e.target.value as NewsletterSubscriber["source"])
                  }
                  className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] text-ink"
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
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  Add Subscriber
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
