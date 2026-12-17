"use client";

import { useState } from "react";
import { Check, Minus, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { ROLE_PERMISSION_MATRIX } from "@/data/admin/operations";
import { useToast } from "@/components/admin/Toast";
import { AuthorAvatar } from "@/components/admin/AuthorAvatar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { FormField } from "@/components/admin/FormField";
import { ConfirmationDialog } from "@/components/admin/ConfirmationDialog";
import { formatDateTime } from "@/lib/utils";
import type { TeamMember, TeamRole } from "@/types/admin";

const ROLES: TeamRole[] = [
  "Admin",
  "Managing Editor",
  "Senior Editor",
  "Author",
  "SEO Strategist",
];

export default function TeamPermissionsPage() {
  const {
    teamMembers,
    inviteTeamMember,
    updateTeamMemberRole,
    removeTeamMember,
  } = useAdminStore();
  const { showToast } = useToast();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("Author");
  const [department, setDepartment] = useState("Editorial");
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.includes("@")) return;
    inviteTeamMember({ name, email, role, department });
    setInviteOpen(false);
    setName("");
    setEmail("");
    showToast({
      title: "Team invitation sent (Demo)",
      description: `Added ${name} as ${role} in local demo roster.`,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Team &amp; Permissions
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Manage editorial staff roles, invitations, and role-based publishing capabilities (frontend demonstration).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cobalt px-4 text-[12.5px] font-semibold text-white shadow-sm hover:bg-cobalt-dark self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>Invite Team Member</span>
        </button>
      </div>

      {/* Team Member Roster */}
      <section className="rounded-2xl border border-border bg-white overflow-hidden">
        <div className="border-b border-border px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-[15.5px] font-bold text-ink">
              Newsroom Roster ({teamMembers.length})
            </h2>
            <p className="text-[12px] text-muted">
              Update roles inline or revoke demo workspace access
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-cobalt-soft px-2.5 py-0.5 text-[11px] font-bold text-cobalt">
            <ShieldCheck className="h-3.5 w-3.5" />
            RBAC Preview
          </span>
        </div>

        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-canvas/75 text-[11px] font-bold uppercase tracking-wider text-muted">
                <th className="px-5 py-3">Member</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Active</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {teamMembers.map((member) => (
                <tr key={member.id} className="hover:bg-cobalt-soft/20">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <AuthorAvatar
                        name={member.name}
                        avatar={member.avatar}
                        size="sm"
                      />
                      <div>
                        <p className="text-[13px] font-semibold text-ink">
                          {member.name}
                        </p>
                        <p className="text-[11.5px] text-muted">{member.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[12.5px] text-ink">
                    {member.department}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Role for ${member.name}`}
                      value={member.role}
                      onChange={(e) => {
                        const nextRole = e.target.value as TeamRole;
                        updateTeamMemberRole(member.id, nextRole);
                        showToast({
                          title: "Role updated (Demo)",
                          description: `${member.name} is now ${nextRole}.`,
                        });
                      }}
                      className="h-8 rounded-lg border border-border bg-white px-2.5 text-[12px] font-semibold text-ink focus:border-cobalt focus:outline-none cursor-pointer"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={member.status} />
                  </td>
                  <td className="px-4 py-3 text-[12px] text-muted tabular-nums">
                    {formatDateTime(member.lastActive)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      disabled={member.id === "tm-01"}
                      onClick={() => setRemoveTarget(member)}
                      aria-label={`Remove ${member.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-muted hover:bg-rose-50 hover:text-danger disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Permission Matrix */}
      <section className="rounded-2xl border border-border bg-white overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15.5px] font-bold text-ink">
            Role Permission Matrix
          </h2>
          <p className="text-[12px] text-muted">
            Editorial capability boundaries by publication role (demonstration reference)
          </p>
        </div>
        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-canvas/75 text-[11px] font-bold uppercase tracking-wider text-muted">
                <th className="px-5 py-3">Capability</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-4 py-3 text-center">
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {ROLE_PERMISSION_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="px-5 py-3.5">
                    <p className="text-[13px] font-semibold text-ink">
                      {row.capability}
                    </p>
                    <p className="text-[11.5px] text-muted">{row.description}</p>
                  </td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-4 py-3.5 text-center">
                      {row.roles[r] ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-success">
                          <Check className="h-3.5 w-3.5" aria-label="Allowed" />
                        </span>
                      ) : (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <Minus className="h-3.5 w-3.5" aria-label="Restricted" />
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Invite Modal */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
          onClick={() => setInviteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Invite Team Member"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-[16px] font-bold text-ink">
                Invite Newsroom Member (Demo)
              </h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded p-1 text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleInvite} className="mt-4 space-y-3.5">
              <FormField label="Full Name" htmlFor="inv-name" required>
                <input
                  id="inv-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Nadia Koury"
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <FormField label="Work Email" htmlFor="inv-email" required>
                <input
                  id="inv-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nadia@klientyora.com"
                  className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Role" htmlFor="inv-role">
                  <select
                    id="inv-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as TeamRole)}
                    className="h-9 w-full rounded-lg border border-border bg-white px-2.5 text-[12.5px] text-ink"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Department" htmlFor="inv-dept">
                  <input
                    id="inv-dept"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border px-3 text-[13px] text-ink"
                  />
                </FormField>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="h-9 rounded-lg border border-border px-4 text-[12.5px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-cobalt px-4 text-[12.5px] font-semibold text-white cursor-pointer"
                >
                  Send Demo Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (!removeTarget) return;
          removeTeamMember(removeTarget.id);
          showToast({
            title: "Team member removed",
            description: `${removeTarget.name} removed from demo roster.`,
            variant: "info",
          });
        }}
        title="Remove team member?"
        description="Removes this user from the local demo team list."
        confirmLabel="Remove Member"
        variant="danger"
      />
    </div>
  );
}
