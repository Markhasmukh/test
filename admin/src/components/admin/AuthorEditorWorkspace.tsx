"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  MapPin,
  Plus,
  Save,
  X,
} from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { useToast } from "@/components/admin/Toast";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FormField } from "@/components/admin/FormField";
import { ImagePickerModal } from "@/components/admin/ImagePicker";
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

  const authorArticles = useMemo(() => {
    if (!authorId) return [];
    return articles.filter((a) => a.authorId === authorId);
  }, [articles, authorId]);

  if (authorId && !existing) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-white p-8 text-center">
        <h1 className="text-[18px] font-bold text-ink">Author not found</h1>
        <p className="mt-1 text-[13px] text-muted">
          This author profile does not exist in the current demo session ({authors.length} authors loaded).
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

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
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

    if (isEditMode && authorId) {
      updateAuthor(authorId, payload);
      showToast({
        title: "Author profile updated",
        description: `Saved editorial profile for ${payload.name}.`,
      });
    } else {
      const created = createAuthor(payload);
      showToast({
        title: "Author created (Demo)",
        description: `${created.name} added to the Klientyora author directory.`,
      });
      router.replace(`/admin/authors/${created.id}/edit`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/authors"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-3 text-[12.5px] font-semibold text-ink hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Authors
          </Link>
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink">
              {isEditMode ? `Edit Author · ${form.name}` : "Add New Author"}
            </h1>
            <p className="text-[12.5px] text-muted">
              Editorial byline, domain expertise, social verification, and author SEO.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>{isEditMode ? "Save Author Profile" : "Create Author"}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-medium text-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Form Columns */}
        <form onSubmit={handleSave} className="space-y-5">
          {/* Profile */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-[15px] font-bold text-ink border-b border-border pb-3">
              Profile Information
            </h2>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <AuthorAvatar name={form.name || "Author"} avatar={form.avatar} size="xl" />
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAvatarPickerOpen(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 text-[12px] font-semibold text-ink hover:bg-slate-100 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-cobalt" />
                    Choose Portrait
                  </button>
                  {form.avatar && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, avatar: "" }))}
                      className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-[12px] text-muted hover:text-danger cursor-pointer"
                    >
                      Clear Photo
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] text-muted">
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
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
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
                  className="h-9 w-full rounded-lg border border-border px-3 font-mono text-[12.5px] text-cobalt focus:border-cobalt focus:outline-none"
                />
              </FormField>

              <FormField label="Professional Title / Role" htmlFor="au-role" required>
                <input
                  id="au-role"
                  type="text"
                  value={form.role}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  placeholder="e.g. Senior Cybersecurity Editor"
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-[13px] text-ink focus:border-cobalt focus:outline-none"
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
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink focus:border-cobalt focus:outline-none"
              />
            </FormField>
          </section>

          {/* Expertise & Topics */}
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-[15px] font-bold text-ink border-b border-border pb-3">
              Expertise &amp; Publication Beats
            </h2>

            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-ink">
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
                  className="h-9 flex-1 rounded-lg border border-border px-3 text-[13px] text-ink focus:border-cobalt focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addExpertise}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-canvas px-3 text-[12.5px] font-semibold text-ink hover:bg-slate-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {form.expertise.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-cobalt-soft px-3 py-1 text-[12px] font-semibold text-cobalt"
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
                      className="hover:text-ink cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-ink">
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
                        "rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-cobalt bg-cobalt text-white"
                          : "border-border bg-white text-muted hover:text-ink"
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
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-[15px] font-bold text-ink border-b border-border pb-3">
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
          <section className="rounded-2xl border border-border bg-white overflow-hidden shadow-xs">
            <div className="border-b border-border bg-navy px-5 py-3 flex items-center justify-between text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan">
                Public Author Masthead Preview
              </span>
              <StatusBadge status={form.status} />
            </div>
            <div className="bg-public-paper p-5 text-public-ink">
              <div className="border-2 border-public-ink bg-white p-5">
                <div className="flex items-start gap-4">
                  <AuthorAvatar
                    name={form.name || "Author"}
                    avatar={form.avatar}
                    size="xl"
                  />
                  <div className="min-w-0">
                    <h3 className="text-[20px] font-bold text-public-ink leading-tight">
                      {form.name || "Author Name"}
                    </h3>
                    <p className="mt-0.5 text-[13px] font-semibold text-cobalt">
                      {form.role || "Editorial Role"}
                    </p>
                    {form.location && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-slate-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {form.location}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-slate-700">
                  {form.bio ||
                    "Author editorial biography preview will appear here as you write."}
                </p>
                {form.expertise.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {form.expertise.map((exp) => (
                      <span
                        key={exp}
                        className="rounded-full border border-public-ink/25 bg-public-paper px-2.5 py-0.5 text-[11px] font-semibold text-public-ink"
                      >
                        {exp}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3 text-[11.5px] font-semibold text-slate-600">
                  {form.socialLinks.linkedin && (
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" /> LinkedIn
                    </span>
                  )}
                  {form.socialLinks.twitter && (
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" /> X
                    </span>
                  )}
                  {form.socialLinks.github && (
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="h-3 w-3" /> GitHub
                    </span>
                  )}
                  {form.socialLinks.website && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3 w-3" /> Website
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Articles Written by Author */}
          <section className="rounded-2xl border border-border bg-white p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-cobalt" />
                <h2 className="text-[14.5px] font-bold text-ink">
                  Articles by {form.name || "Author"} ({authorArticles.length})
                </h2>
              </div>
            </div>

            {authorArticles.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">
                No articles assigned to this author yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {authorArticles.map((art) => (
                  <li key={art.id}>
                    <Link
                      href={`/admin/articles/${art.id}/edit`}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border p-3 hover:border-cobalt/40 hover:bg-cobalt-soft/20 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink line-clamp-2">
                          {art.title}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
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
