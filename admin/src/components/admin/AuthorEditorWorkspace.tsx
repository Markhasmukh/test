"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ExternalLink, FileText, Globe, ImagePlus, MapPin, Plus, Save, X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FormField } from "@/components/admin/FormField";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
import { LoadingState } from "@/components/admin/LoadingState";
import { cn, formatDisplayDate, slugify } from "@/lib/utils";
import type { AdminAuthor, AuthorStatus } from "@/types/admin";

interface AuthorEditorWorkspaceProps {
  authorId?: string;
}

function emptyAuthor(): Omit<AdminAuthor, "id" | "joinedAt"> {
  return {
    slug: "",
    name: "",
    role: "",
    avatar: "",
    bio: "",
    expertise: [],
    topicsCovered: [],
    location: "",
    status: "active",
    socialLinks: {
      linkedin: "",
      twitter: "",
      github: "",
      website: "",
    },
    seoTitle: "",
    metaDescription: "",
  };
}

export function AuthorEditorWorkspace({ authorId }: AuthorEditorWorkspaceProps) {
  const router = useRouter();
  const {
    hydrated,
    authors,
    articles,
    categories,
    getAuthorById,
    createAuthor,
    updateAuthor,
  } = useAdminStore();
  const { showToast } = useToast();

  const existing = authorId ? getAuthorById(authorId) : undefined;
  const isEditMode = Boolean(authorId && existing);
  const [initialized, setInitialized] = useState(!authorId || Boolean(existing));
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Omit<AdminAuthor, "id" | "joinedAt">>(() =>
    existing
      ? {
        slug: existing.slug,
        name: existing.name,
        role: existing.role,
        avatar: existing.avatar,
        bio: existing.bio,
        expertise: [...existing.expertise],
        topicsCovered: [...existing.topicsCovered],
        location: existing.location,
        status: existing.status,
        socialLinks: { ...existing.socialLinks },
        seoTitle: existing.seoTitle,
        metaDescription: existing.metaDescription,
      }
      : emptyAuthor()
  );

  const [slugTouched, setSlugTouched] = useState(Boolean(existing));
  const [expertiseInput, setExpertiseInput] = useState("");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authorId || initialized || !hydrated) return;
    const found = getAuthorById(authorId);
    if (found) {
      setForm({
        slug: found.slug,
        name: found.name,
        role: found.role,
        avatar: found.avatar,
        bio: found.bio,
        expertise: [...found.expertise],
        topicsCovered: [...found.topicsCovered],
        location: found.location,
        status: found.status,
        socialLinks: { ...found.socialLinks },
        seoTitle: found.seoTitle,
        metaDescription: found.metaDescription,
      });
      setSlugTouched(true);
    }
    setInitialized(true);
  }, [authorId, initialized, hydrated, getAuthorById]);

  const authorArticles = useMemo(() => {
    if (!authorId) return [];
    return articles.filter((a) => a.authorId === authorId);
  }, [articles, authorId]);

  if (authorId && !hydrated) {
    return <LoadingState label="Loading author profile..." />;
  }

  if (authorId && hydrated && !existing) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-white p-8 text-center shadow-sm">
        <h1 className="text-[18px] font-bold text-ink">Author not found</h1>
        <p className="mt-1 text-[13px] text-muted">
          This author profile could not be found in PostgreSQL ({authors.length} authors loaded).
        </p>
        <Link
          href="/admin/authors"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-cobalt px-4 text-[13px] font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Authors
        </Link>
      </div>
    );
  }

  function handleNameChange(name: string) {
    setForm((prev) => ({
      ...prev,
      name,
      slug: slugTouched ? prev.slug : slugify(name),
      seoTitle: prev.seoTitle || (name ? `${name} | Klientyora` : ""),
    }));
  }

  function addExpertise() {
    const val = expertiseInput.trim();
    if (!val || form.expertise.includes(val)) return;
    setForm((prev) => ({ ...prev, expertise: [...prev.expertise, val] }));
    setExpertiseInput("");
  }

  function toggleTopic(topicName: string) {
    setForm((prev) => ({
      ...prev,
      topicsCovered: prev.topicsCovered.includes(topicName)
        ? prev.topicsCovered.filter((t) => t !== topicName)
        : [...prev.topicsCovered, topicName],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.name.trim() || !form.role.trim()) {
      setError("Full name and professional title/role are required.");
      return;
    }
    setError(null);
    const payload = {
      ...form,
      slug: slugify(form.slug || form.name),
      seoTitle: form.seoTitle || `${form.name} — ${form.role} | Klientyora`,
      metaDescription: form.metaDescription || form.bio.slice(0, 155),
    };

    setSaving(true);
    try {
      if (isEditMode && authorId) {
        await updateAuthor(authorId, payload);
        showToast({
          title: "Author profile updated",
          description: `Saved editorial profile for ${payload.name}.`,
        });
      } else {
        const created = await createAuthor(payload);
        showToast({
          title: "Author created",
          description: `${created.name} saved to PostgreSQL.`,
        });
        router.replace(`/admin/authors/${created.id}/edit`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save author.";
      setError(msg);
      showToast({
        title: "Could not save author",
        description: msg,
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-[18px] bg-white p-5 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/authors"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-3.5 text-[12px] font-bold text-[#3D5251] hover:bg-[#D5E3E1]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Authors
          </Link>
          <div>
            <h1 className="text-[20px] sm:text-[22px] font-extrabold tracking-tight text-[#243332]">
              {isEditMode ? `Edit Author · ${form.name}` : "Add New Author"}
            </h1>
            <p className="text-[12.5px] text-[#6C7E7C]">
              Editorial byline, domain expertise, social verification, and author SEO.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] disabled:opacity-60 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Saving..." : isEditMode ? "Save Author Profile" : "Create Author"}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-[16px] bg-[#FBECE9] px-4 py-3 text-[13px] font-medium text-[#C95D4E]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Form Columns */}
        <form onSubmit={handleSave} className="space-y-5">
          {/* Profile */}
          <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
            <h2 className="text-[15px] font-bold text-[#243332] border-b border-dashed border-[#CEDCDA] pb-3">
              Profile Information
            </h2>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <AuthorAvatar name={form.name || "Author"} avatar={form.avatar} size="xl" />
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAvatarPickerOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E3ECEB] px-3.5 text-[12px] font-bold text-[#3D5251] hover:bg-[#D49E35] hover:text-white transition-colors cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Choose Portrait
                  </button>
                  {form.avatar && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, avatar: "" }))}
                      className="inline-flex h-9 items-center rounded-full bg-[#FBECE9] px-3 text-[12px] font-semibold text-[#C95D4E] cursor-pointer"
                    >
                      Clear Photo
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] text-[#6C7E7C]">
                  Uses editorial headshot or automatically falls back to crisp typographic initials.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Full Name" htmlFor="au-name" required>
                <input
                  id="au-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Elena Vance"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] font-medium text-[#243332] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/15"
                />
              </FormField>

              <FormField label="Unique Slug" htmlFor="au-slug" required>
                <input
                  id="au-slug"
                  type="text"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((p) => ({ ...p, slug: slugify(e.target.value) }));
                  }}
                  placeholder="elena-vance"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 font-mono text-[12.5px] font-bold text-[#3D5251] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/15"
                />
              </FormField>

              <FormField label="Professional Title / Role" htmlFor="au-role" required>
                <input
                  id="au-role"
                  type="text"
                  value={form.role}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  placeholder="e.g. Senior Cybersecurity Editor"
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/15"
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Location" htmlFor="au-loc">
                  <input
                    id="au-loc"
                    type="text"
                    value={form.location}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="London, UK"
                    className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/15"
                  />
                </FormField>
                <FormField label="Status" htmlFor="au-status">
                  <select
                    id="au-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        status: e.target.value as AuthorStatus,
                      }))
                    }
                    className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] font-semibold text-[#243332] focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="guest">Guest</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </FormField>
              </div>
            </div>

            <FormField label="Editorial Biography" htmlFor="au-bio">
              <textarea
                id="au-bio"
                rows={4}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder="Background, past engineering or editorial leadership, and technical focus areas..."
                className="w-full rounded-[16px] bg-[#E3ECEB] px-4 py-3 text-[13.5px] leading-relaxed text-[#243332] focus:outline-none focus:ring-2 focus:ring-[#3D5251]/15"
              />
            </FormField>
          </section>

          {/* Expertise & Topics */}
          <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
            <h2 className="text-[15px] font-bold text-[#243332] border-b border-dashed border-[#CEDCDA] pb-3">
              Expertise &amp; Publication Beats
            </h2>

            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-[#243332]">
                Expertise Areas
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={expertiseInput}
                  onChange={(e) => setExpertiseInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addExpertise();
                    }
                  }}
                  placeholder="Add expertise (e.g. Zero-Trust, Go, eBPF)"
                  className="h-10 flex-1 rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addExpertise}
                  className="inline-flex h-10 items-center gap-1 rounded-full bg-[#3D5251] px-4 text-[12px] font-bold text-white hover:bg-[#314342] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#D49E35]" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {form.expertise.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF4E4] px-3 py-1 text-[12px] font-bold text-[#9A6F18]"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          expertise: p.expertise.filter((e) => e !== item),
                        }))
                      }
                      aria-label={`Remove ${item}`}
                      className="hover:text-[#243332] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-[#243332]">
                Topics Covered
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = form.topicsCovered.includes(cat.name);
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => toggleTopic(cat.name)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-[12px] font-bold transition-colors cursor-pointer",
                        active
                          ? "bg-[#3D5251] text-white"
                          : "bg-[#E3ECEB] text-[#566A68] hover:text-[#243332]"
                      )}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Social Links & SEO */}
          <section className="rounded-[20px] bg-white p-5 sm:p-6 space-y-4 shadow-[0_8px_24px_-10px_rgba(36,51,50,0.12)]">
            <h2 className="text-[15px] font-bold text-[#243332] border-b border-dashed border-[#CEDCDA] pb-3">
              Social Verification &amp; Author SEO
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="LinkedIn URL" htmlFor="au-li">
                <input
                  id="au-li"
                  type="url"
                  value={form.socialLinks.linkedin ?? ""}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      socialLinks: { ...p.socialLinks, linkedin: e.target.value },
                    }))
                  }
                  placeholder="https://linkedin.com/in/..."
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="X (Twitter) URL" htmlFor="au-x">
                <input
                  id="au-x"
                  type="url"
                  value={form.socialLinks.twitter ?? ""}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      socialLinks: { ...p.socialLinks, twitter: e.target.value },
                    }))
                  }
                  placeholder="https://x.com/..."
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="GitHub URL" htmlFor="au-gh">
                <input
                  id="au-gh"
                  type="url"
                  value={form.socialLinks.github ?? ""}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      socialLinks: { ...p.socialLinks, github: e.target.value },
                    }))
                  }
                  placeholder="https://github.com/..."
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Personal Website" htmlFor="au-web">
                <input
                  id="au-web"
                  type="url"
                  value={form.socialLinks.website ?? ""}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      socialLinks: { ...p.socialLinks, website: e.target.value },
                    }))
                  }
                  placeholder="https://..."
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-border">
              <FormField label="Author SEO Title" htmlFor="au-seotitle">
                <input
                  id="au-seotitle"
                  type="text"
                  value={form.seoTitle}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, seoTitle: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
              <FormField label="Meta Description" htmlFor="au-seodesc">
                <input
                  id="au-seodesc"
                  type="text"
                  value={form.metaDescription}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, metaDescription: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-border px-3 text-[12.5px] text-ink focus:border-cobalt focus:outline-none"
                />
              </FormField>
            </div>
          </section>
        </form>

        {/* Right Column: Publication Profile Preview + Author's Articles */}
        <aside className="space-y-5">
          {/* Editorial Profile Preview Card */}
          <section className="rounded-[20px] bg-white overflow-hidden shadow-[0_10px_28px_-12px_rgba(36,51,50,0.14)]">
            <div className="bg-[#3D5251] px-5 py-3.5 flex items-center justify-between text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#D49E35]">
                Public Author Masthead Preview
              </span>
              <StatusBadge status={form.status} />
            </div>
            <div className="bg-[#F5F8F8] p-5 text-public-ink">
              <div className="rounded-[16px] bg-white p-5 shadow-xs">
                <div className="flex items-start gap-4">
                  <AuthorAvatar
                    name={form.name || "Author"}
                    avatar={form.avatar}
                    size="xl"
                  />
                  <div className="min-w-0">
                    <h3 className="text-[20px] font-bold text-[#243332] leading-tight">
                      {form.name || "Author Name"}
                    </h3>
                    <p className="mt-0.5 text-[13px] font-bold text-[#D49E35]">
                      {form.role || "Editorial Role"}
                    </p>
                    {form.location && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-[#6C7E7C]">
                        <MapPin className="h-3.5 w-3.5" />
                        {form.location}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-[#4C5F5D]">
                  {form.bio ||
                    "Author editorial biography preview will appear here as you write."}
                </p>
                {form.expertise.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {form.expertise.map((exp) => (
                      <span
                        key={exp}
                        className="rounded-full bg-[#E3ECEB] px-2.5 py-0.5 text-[11px] font-bold text-[#3D5251]"
                      >
                        {exp}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-dashed border-[#CEDCDA] pt-3 text-[11.5px] font-semibold text-[#6C7E7C]">
                  {form.socialLinks.linkedin && (
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3 text-[#D49E35]" /> LinkedIn
                    </span>
                  )}
                  {form.socialLinks.twitter && (
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3 text-[#D49E35]" /> X
                    </span>
                  )}
                  {form.socialLinks.github && (
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3 text-[#D49E35]" /> GitHub
                    </span>
                  )}
                  {form.socialLinks.website && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3 w-3 text-[#D49E35]" /> Website
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Articles Written by Author */}
          <section className="rounded-[20px] bg-white p-5 shadow-[0_10px_28px_-12px_rgba(36,51,50,0.14)]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-[#CEDCDA]">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#D49E35]" />
                <h2 className="text-[14.5px] font-bold text-[#243332]">
                  Articles by {form.name || "Author"} ({authorArticles.length})
                </h2>
              </div>
            </div>

            {authorArticles.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-[#6C7E7C]">
                No articles assigned to this author yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-dashed divide-[#CEDCDA]">
                {authorArticles.map((art) => (
                  <li key={art.id} className="py-2.5 first:pt-1 last:pb-1">
                    <Link
                      href={`/admin/articles/${art.id}/edit`}
                      className="flex items-start justify-between gap-3 rounded-[12px] p-2 hover:bg-[#F5F8F8] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#243332] line-clamp-2">
                          {art.title}
                        </p>
                        <p className="mt-1 text-[11px] text-[#6C7E7C]">
                          {formatDisplayDate(art.publishedAt)} · {art.readingMinutes} min read
                        </p>
                      </div>
                      <StatusBadge status={art.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <ImagePickerModal
        open={avatarPickerOpen}
        onClose={() => setAvatarPickerOpen(false)}
        selectedUrl={form.avatar}
        onSelect={(media) => setForm((p) => ({ ...p, avatar: media.url }))}
        title="Select Author Portrait"
      />
    </div>
  );
}
