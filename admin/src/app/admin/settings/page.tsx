"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Lock,
  Navigation,
  Palette,
  Plus,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
import { FormField } from "@/components/admin/FormField";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { cn, formatDateTime } from "@/lib/utils";
import type { SiteSettings } from "@/types/admin";

type SettingsSection =
  | "general"
  | "branding"
  | "navigation"
  | "account"
  | "security";

export default function SettingsPage() {
  const { hydrated, siteSettings, updateSiteSettings } = useAdminStore();
  const { showToast } = useToast();

  const [section, setSection] = useState<SettingsSection>("general");
  const [form, setForm] = useState<SiteSettings>(() =>
    structuredClone(siteSettings)
  );
  const [synced, setSynced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [changingPw, setChangingPw] = useState(false);
  const [sessionUser, setSessionUser] = useState<{
    email: string;
    name: string;
    role: string;
    totpEnabled: boolean;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { email: string; name: string; role: string; totpEnabled: boolean } } | null) => {
        if (data?.user) setSessionUser(data.user);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (hydrated && !synced) {
      setForm(structuredClone(siteSettings));
      setSynced(true);
    }
  }, [hydrated, synced, siteSettings]);

  async function handleSaveAll() {
    if (saving) return;
    setSaving(true);
    try {
      await updateSiteSettings(form);
      showToast({
        title: "Settings saved",
        description: `Saved publication ${section} settings to PostgreSQL.`,
      });
    } catch (error) {
      showToast({
        title: "Could not save settings",
        description: error instanceof Error ? error.message : "Save failed.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (changingPw) return;
    if (!currentPw || newPw.length < 10) {
      showToast({
        title: "Invalid password",
        description: "Enter your current password and a new password (10+ characters).",
        variant: "error",
      });
      return;
    }
    if (newPw !== confirmPw) {
      showToast({
        title: "Passwords do not match",
        description: "Confirm password must match the new password.",
        variant: "error",
      });
      return;
    }

    setChangingPw(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        updated?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.updated) {
        showToast({
          title: "Password update failed",
          description: data.error?.message ?? "Could not update password.",
          variant: "error",
        });
        return;
      }
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      showToast({
        title: "Password updated",
        description: "Password hash updated. Other active sessions were signed out.",
      });
    } catch {
      showToast({
        title: "Network error",
        description: "Could not reach the authentication server.",
        variant: "error",
      });
    } finally {
      setChangingPw(false);
    }
  }

  const navItems: Array<{
    key: SettingsSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "general", label: "General", icon: Settings },
    { key: "branding", label: "Branding", icon: Palette },
    { key: "navigation", label: "Navigation", icon: Navigation },
    { key: "account", label: "Account", icon: UserCircle2 },
    { key: "security", label: "Security", icon: Shield },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Configuration"
        eyebrowColor="#D49E35"
        title="Publication Settings"
        description="Manage publication identity, Klientyora visual branding, site navigation, admin profile, and security."
        actions={
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
        {/* Grouped Settings Nav */}
        <aside className="space-y-1.5 rounded-[20px] bg-[#3D5251] p-3.5 h-fit text-white shadow-[0_14px_34px_-12px_rgba(36,51,50,0.42)]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-[12.5px] font-bold transition-colors cursor-pointer",
                  active
                    ? "bg-[#E4ECEB] text-[#243332]"
                    : "text-[#D9E5E3] hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-[#D49E35]" : "text-[#BFD0CE]")} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="my-2 border-t border-dashed border-white/15" />
          <Link
            href="/admin/team"
            className="flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-[12.5px] font-bold text-[#F4D078] hover:bg-white/10"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Team &amp; Permissions →</span>
          </Link>
        </aside>

        {/* Main Settings Panel */}
        <div className="rounded-[20px] bg-white p-5 sm:p-7 space-y-5 shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
          {section === "general" && (
            <>
              <h2 className="text-[17px] font-bold text-ink border-b border-border pb-3">
                General Publication Details
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Website Name" htmlFor="set-name">
                  <input
                    id="set-name"
                    type="text"
                    value={form.general.siteName}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        general: { ...form.general, siteName: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="Editorial Tagline" htmlFor="set-tag">
                  <input
                    id="set-tag"
                    type="text"
                    value={form.general.tagline}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        general: { ...form.general, tagline: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
              </div>
              <FormField label="Website Description" htmlFor="set-desc">
                <textarea
                  id="set-desc"
                  rows={3}
                  value={form.general.description}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      general: { ...form.general, description: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-border px-3 py-2 text-[13px] text-ink"
                />
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Default Timezone" htmlFor="set-tz">
                  <select
                    id="set-tz"
                    value={form.general.timezone}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        general: { ...form.general, timezone: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] text-ink"
                  >
                    <option value="UTC">UTC</option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="America/New_York">America/New_York</option>
                    <option value="Asia/Kolkata">Asia/Kolkata</option>
                  </select>
                </FormField>
                <FormField label="Date Format" htmlFor="set-df">
                  <select
                    id="set-df"
                    value={form.general.dateFormat}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        general: { ...form.general, dateFormat: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px] text-ink"
                  >
                    <option value="MMM d, yyyy">Dec 17, 2026</option>
                    <option value="yyyy-MM-dd">2026-12-17</option>
                    <option value="dd MMM yyyy">17 Dec 2026</option>
                  </select>
                </FormField>
                <FormField label="Editorial Desk Email" htmlFor="set-email">
                  <input
                    id="set-email"
                    type="email"
                    value={form.general.contactEmail}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        general: { ...form.general, contactEmail: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
              </div>
            </>
          )}

          {section === "branding" && (
            <>
              <h2 className="text-[17px] font-bold text-ink border-b border-border pb-3">
                Klientyora Brand Assets &amp; Colours
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-canvas/60 p-4 space-y-2">
                  <p className="text-[12px] font-semibold text-ink">
                    Light Surface Wordmark
                  </p>
                  <div className="flex h-16 items-center justify-center rounded-lg border border-border bg-white p-3">
                    {form.branding.logoLight ? (
                      <Image
                        src={form.branding.logoLight}
                        alt="Klientyora Light Logo"
                        width={154}
                        height={33}
                        className="h-7 w-auto object-contain"
                      />
                    ) : (
                      <span className="text-[12px] text-muted">No logo set</span>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-canvas/60 p-4 space-y-2">
                  <p className="text-[12px] font-semibold text-ink">
                    Dark Surface Wordmark
                  </p>
                  <div className="flex h-16 items-center justify-center rounded-lg bg-navy p-3">
                    {form.branding.logoDark ? (
                      <Image
                        src={form.branding.logoDark}
                        alt="Klientyora White Logo"
                        width={154}
                        height={33}
                        className="h-7 w-auto object-contain"
                      />
                    ) : (
                      <span className="text-[12px] text-slate-300">No logo set</span>
                    )}
                  </div>
                </div>
              </div>
              <FormField label="Primary Brand Colour" htmlFor="brand-col">
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={form.branding.primaryColor}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        branding: {
                          ...form.branding,
                          primaryColor: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-14 cursor-pointer rounded-lg border border-border p-1"
                  />
                  <input
                    id="brand-col"
                    type="text"
                    value={form.branding.primaryColor}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        branding: {
                          ...form.branding,
                          primaryColor: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-40 rounded-lg border border-border px-3 font-mono text-[13px] text-ink"
                  />
                </div>
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="X / Twitter" htmlFor="soc-x">
                  <input
                    id="soc-x"
                    type="url"
                    value={form.branding.socialX}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        branding: { ...form.branding, socialX: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="LinkedIn" htmlFor="soc-li">
                  <input
                    id="soc-li"
                    type="url"
                    value={form.branding.socialLinkedIn}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        branding: {
                          ...form.branding,
                          socialLinkedIn: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="GitHub" htmlFor="soc-gh">
                  <input
                    id="soc-gh"
                    type="url"
                    value={form.branding.socialGitHub}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        branding: {
                          ...form.branding,
                          socialGitHub: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="YouTube" htmlFor="soc-yt">
                  <input
                    id="soc-yt"
                    type="url"
                    value={form.branding.socialYouTube}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        branding: {
                          ...form.branding,
                          socialYouTube: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
              </div>
            </>
          )}

          {section === "navigation" && (
            <>
              <h2 className="text-[17px] font-bold text-ink border-b border-border pb-3">
                Header &amp; Footer Navigation Links
              </h2>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    Header Links
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        navigation: {
                          ...form.navigation,
                          headerLinks: [
                            ...form.navigation.headerLinks,
                            {
                              id: `nav-${Date.now()}`,
                              label: "New Link",
                              href: "/",
                              visible: true,
                            },
                          ],
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[12px] font-semibold text-cobalt cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Header Link
                  </button>
                </div>
                {form.navigation.headerLinks.map((link, idx) => (
                  <div
                    key={link.id}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto_auto] items-center rounded-xl border border-border p-2.5"
                  >
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            headerLinks: form.navigation.headerLinks.map((l, i) =>
                              i === idx ? { ...l, label: e.target.value } : l
                            ),
                          },
                        })
                      }
                      className="h-8 rounded-lg border border-border px-2.5 text-[12.5px] font-semibold text-ink"
                    />
                    <input
                      type="text"
                      value={link.href}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            headerLinks: form.navigation.headerLinks.map((l, i) =>
                              i === idx ? { ...l, href: e.target.value } : l
                            ),
                          },
                        })
                      }
                      className="h-8 rounded-lg border border-border px-2.5 font-mono text-[12px] text-muted"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            headerLinks: form.navigation.headerLinks.map((l, i) =>
                              i === idx ? { ...l, visible: !l.visible } : l
                            ),
                          },
                        })
                      }
                      className="rounded-lg border border-border p-1.5 text-muted hover:text-ink cursor-pointer"
                    >
                      {link.visible ? (
                        <Eye className="h-4 w-4 text-success" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            headerLinks: form.navigation.headerLinks.filter(
                              (_, i) => i !== idx
                            ),
                          },
                        })
                      }
                      className="rounded-lg border border-border p-1.5 text-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <h3 className="text-[13.5px] font-bold text-ink">
                  Footer Links
                </h3>
                {form.navigation.footerLinks.map((link, idx) => (
                  <div
                    key={link.id}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] items-center rounded-xl border border-border p-2.5"
                  >
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            footerLinks: form.navigation.footerLinks.map((l, i) =>
                              i === idx ? { ...l, label: e.target.value } : l
                            ),
                          },
                        })
                      }
                      className="h-8 rounded-lg border border-border px-2.5 text-[12.5px] font-semibold text-ink"
                    />
                    <input
                      type="text"
                      value={link.href}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            footerLinks: form.navigation.footerLinks.map((l, i) =>
                              i === idx ? { ...l, href: e.target.value } : l
                            ),
                          },
                        })
                      }
                      className="h-8 rounded-lg border border-border px-2.5 font-mono text-[12px] text-muted"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          navigation: {
                            ...form.navigation,
                            footerLinks: form.navigation.footerLinks.map((l, i) =>
                              i === idx ? { ...l, visible: !l.visible } : l
                            ),
                          },
                        })
                      }
                      className="rounded-lg border border-border p-1.5 text-muted hover:text-ink cursor-pointer"
                    >
                      {link.visible ? (
                        <Eye className="h-4 w-4 text-success" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === "account" && (
            <>
              <h2 className="text-[17px] font-bold text-ink border-b border-border pb-3">
                Admin Profile &amp; Credentials
              </h2>
              <div className="flex items-center gap-4">
                <AuthorAvatar
                  name={form.account.name}
                  avatar={form.account.avatar}
                  size="xl"
                />
                <button
                  type="button"
                  onClick={() => setAvatarPickerOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-canvas px-3.5 text-[12.5px] font-semibold text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <ImagePlus className="h-4 w-4 text-cobalt" />
                  Change Profile Image
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Admin Name" htmlFor="acc-name">
                  <input
                    id="acc-name"
                    type="text"
                    value={form.account.name}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        account: { ...form.account, name: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="Email Address" htmlFor="acc-email">
                  <input
                    id="acc-email"
                    type="email"
                    value={form.account.email}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        account: { ...form.account, email: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="Editorial Role" htmlFor="acc-role">
                  <input
                    id="acc-role"
                    type="text"
                    value={form.account.role}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        account: { ...form.account, role: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
                <FormField label="Location" htmlFor="acc-loc">
                  <input
                    id="acc-loc"
                    type="text"
                    value={form.account.location}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        account: { ...form.account, location: e.target.value },
                      })
                    }
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
              </div>

              <form
                onSubmit={handlePasswordSubmit}
                className="border-t border-border pt-5 space-y-3.5"
              >
                <h3 className="flex items-center gap-2 text-[14.5px] font-bold text-ink">
                  <KeyRound className="h-4 w-4 text-cobalt" />
                  Change Password
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <FormField label="Current Password" htmlFor="pw-cur">
                    <input
                      id="pw-cur"
                      type="password"
                      autoComplete="current-password"
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      className="h-9 w-full rounded-lg border border-border px-3 text-[13px]"
                    />
                  </FormField>
                  <FormField label="New Password" htmlFor="pw-new">
                    <input
                      id="pw-new"
                      type="password"
                      autoComplete="new-password"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      className="h-9 w-full rounded-lg border border-border px-3 text-[13px]"
                    />
                  </FormField>
                  <FormField label="Confirm Password" htmlFor="pw-conf">
                    <input
                      id="pw-conf"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      className="h-9 w-full rounded-lg border border-border px-3 text-[13px]"
                    />
                  </FormField>
                </div>
                <button
                  type="submit"
                  disabled={changingPw}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-canvas px-4 text-[12.5px] font-semibold text-ink hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {changingPw ? "Updating..." : "Update Password"}
                </button>
              </form>
            </>
          )}

          {section === "security" && (
            <>
              <h2 className="text-[17px] font-bold text-ink border-b border-border pb-3">
                Security, Two-Factor Authentication &amp; Sessions
              </h2>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-canvas/60 p-4">
                <div>
                  <p className="text-[14px] font-bold text-ink">
                    Two-Factor Authentication (6-Digit Authenticator App)
                  </p>
                  <p className="text-[12px] text-muted">
                    Required for every admin sign-in{sessionUser ? ` · Signed in as ${sessionUser.email}` : ""}. To reset a lost device, run <code className="font-mono text-[11px]">npm run admin:user -- reset-2fa --email &lt;email&gt;</code> in the backend.
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11.5px] font-bold text-success">
                  {sessionUser?.totpEnabled ? "Enforced & Active" : "Enforced"}
                </span>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-[13.5px] font-bold text-ink">
                  Active Sessions
                </h3>
                {form.security.sessions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-4 py-3 text-[12.5px] text-muted">
                    Sessions are verified server-side against PostgreSQL and revoked immediately on sign-out or password change.
                  </p>
                ) : (
                  form.security.sessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-[12.5px]"
                    >
                      <div>
                        <p className="font-semibold text-ink">{sess.device}</p>
                        <p className="text-[11.5px] text-muted">
                          {sess.location} · {sess.lastActive}
                        </p>
                      </div>
                      {sess.current ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-success">
                          Current Session
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setForm({
                              ...form,
                              security: {
                                ...form.security,
                                sessions: form.security.sessions.filter(
                                  (s) => s.id !== sess.id
                                ),
                              },
                            });
                            showToast({
                              title: "Session removed from settings",
                              description: "Click Save Changes to persist.",
                              variant: "info",
                            });
                          }}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11.5px] font-semibold text-danger hover:bg-rose-50 cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2.5 pt-2">
                <h3 className="text-[13.5px] font-bold text-ink">
                  Recent Login Activity
                </h3>
                <div className="overflow-hidden rounded-xl border border-border">
                  <table className="w-full border-collapse text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-border bg-canvas text-[11px] font-bold uppercase text-muted">
                        <th className="px-3.5 py-2.5">Event</th>
                        <th className="px-3.5 py-2.5">IP &amp; Location</th>
                        <th className="px-3.5 py-2.5">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/80">
                      {form.security.loginActivity.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-3.5 py-4 text-center text-muted">
                            No login events recorded.
                          </td>
                        </tr>
                      ) : (
                        form.security.loginActivity.map((log) => (
                          <tr key={log.id}>
                            <td className="px-3.5 py-2.5 font-medium text-ink">
                              {log.event}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[11.5px] text-muted">
                              {log.ip} · {log.location}
                            </td>
                            <td className="px-3.5 py-2.5 text-muted tabular-nums">
                              {formatDateTime(log.timestamp)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <ImagePickerModal
        open={avatarPickerOpen}
        onClose={() => setAvatarPickerOpen(false)}
        selectedUrl={form.account.avatar}
        onSelect={(media) =>
          setForm({
            ...form,
            account: { ...form.account, avatar: media.url },
          })
        }
        title="Select Admin Profile Portrait"
      />
    </div>
  );
}
