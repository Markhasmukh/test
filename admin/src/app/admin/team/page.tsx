"use client";

import { useState } from "react";
import { Check, Minus, ShieldCheck, Trash2, UserPlus, X } from "lucide-react";
import { useAdminStore } from "@/context/AdminStoreContext";
import { ROLE_PERMISSION_MATRIX } from "@/data/admin/operations";
import { useToast } from "@/components/admin/Toast";
import { PageHeader } from "@/components/admin/PageHeader";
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

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.includes("@")) return;
    try {
      const created = await inviteTeamMember({ name: name.trim(), email: email.trim(), role, department: department.trim() || "Editorial" });
      setInviteOpen(false);
      setName("");
      setEmail("");
      showToast({
        title: "Team member added",
        description: `Added ${created.name} as ${created.role}.`,
      });
    } catch (error) {
      showToast({
        title: "Could not add team member",
        description: error instanceof Error ? error.message : "Request failed.",
        variant: "error",
      });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access Governance"
        eyebrowColor="#12A594"
        title="Team & Permissions"
        description="Manage editorial staff roles, invitations, and role-based publishing capabilities."
        statsStrip={[
          { label: "Team Members", value: teamMembers.length, dotColor: "#12A594" },
          {
            label: "Active",
            value: teamMembers.filter((m) => m.status === "active").length,
            dotColor: "#16A36A",
          },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#D49E35] px-5 text-[12px] font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#BA8726] cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>Invite Team Member</span>
          </button>
        }
      />

      {/* Team Member Roster */}
      <section className="rounded-[20px] bg-white overflow-hidden shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
        <div className="border-b border-dashed border-[#CEDCDA] px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-[15.5px] font-bold text-[#243332]">
              Newsroom Roster ({teamMembers.length})
            </h2>
            <p className="text-[12px] text-[#6C7E7C]">
              Update roles inline or remove members from the database roster
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E3ECEB] px-3 py-1 text-[11px] font-bold text-[#3D5251]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#D49E35]" />
            RBAC Preview
          </span>
        </div>

        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                <th className="px-5 py-3.5">Member</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Last Active</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#CEDCDA]">
              {teamMembers.map((member) => (
                <tr key={member.id} className="hover:bg-[#F5F9F8]">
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
                        void updateTeamMemberRole(member.id, nextRole)
                          .then(() => {
                            showToast({
                              title: "Role updated",
                              description: `${member.name} is now ${nextRole}.`,
                            });
                          })
                          .catch((error) => {
                            showToast({
                              title: "Could not update role",
                              description: error instanceof Error ? error.message : "Request failed.",
                              variant: "error",
                            });
                          });
                      }}
                      className="h-9 rounded-full bg-[#E3ECEB] px-3.5 text-[12px] font-bold text-[#243332] focus:outline-none cursor-pointer"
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
                  <td className="px-4 py-3 text-[12px] text-[#6C7E7C] tabular-nums">
                    {formatDateTime(member.lastActive)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      disabled={
                        member.role === "Admin" &&
                        teamMembers.filter((m) => m.role === "Admin").length <= 1
                      }
                      onClick={() => setRemoveTarget(member)}
                      aria-label={`Remove ${member.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E3ECEB] text-[#566A68] hover:bg-[#FBECE9] hover:text-[#C95D4E] disabled:opacity-30 cursor-pointer"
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
      <section className="rounded-[20px] bg-white overflow-hidden shadow-[0_8px_26px_-10px_rgba(36,51,50,0.12)]">
        <div className="border-b border-dashed border-[#CEDCDA] px-5 py-4">
          <h2 className="text-[15.5px] font-bold text-[#243332]">
            Role Permission Matrix
          </h2>
          <p className="text-[12px] text-[#6C7E7C]">
            Editorial capability reference by publication role
          </p>
        </div>
        <div className="overflow-x-auto admin-scrollbar">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-dashed border-[#CEDCDA] bg-[#F7FAFA] text-[10.5px] font-bold uppercase tracking-wider text-[#6C7E7C]">
                <th className="px-5 py-3.5">Capability</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-4 py-3.5 text-center">
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#CEDCDA]">
              {ROLE_PERMISSION_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="px-5 py-3.5">
                    <p className="text-[13px] font-bold text-[#243332]">
                      {row.capability}
                    </p>
                    <p className="text-[11.5px] text-[#6C7E7C]">{row.description}</p>
                  </td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-4 py-3.5 text-center">
                      {row.roles[r] ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#E5F2EE] text-[#2F7D75]">
                          <Check className="h-3.5 w-3.5" aria-label="Allowed" />
                        </span>
                      ) : (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#E3ECEB] text-[#8B9D9B]">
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
          className="fixed inset-0 z-[85] flex items-center justify-center bg-[#243332]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setInviteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Invite Team Member"
        >
          <div
            className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-dashed border-[#CEDCDA] pb-3">
              <h2 className="text-[16px] font-bold text-[#243332]">
                Add Newsroom Member
              </h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-full p-1.5 text-[#6C7E7C] hover:bg-[#E3ECEB] cursor-pointer"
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
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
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
                  className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Role" htmlFor="inv-role">
                  <select
                    id="inv-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as TeamRole)}
                    className="h-10 w-full rounded-full bg-[#E3ECEB] px-3.5 text-[12.5px] font-semibold text-[#243332] focus:outline-none"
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
                    className="h-10 w-full rounded-full bg-[#E3ECEB] px-4 text-[13px] text-[#243332] focus:outline-none"
                  />
                </FormField>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="h-9 rounded-full bg-[#E3ECEB] px-5 text-[12.5px] font-bold text-[#3D5251] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#D49E35] px-5 text-[12.5px] font-bold text-white hover:bg-[#BA8726] cursor-pointer"
                >
                  Add Member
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
          const target = removeTarget;
          void removeTeamMember(target.id)
            .then(() => {
              showToast({
                title: "Team member removed",
                description: `${target.name} removed from roster.`,
                variant: "info",
              });
            })
            .catch((error) => {
              showToast({
                title: "Could not remove member",
                description: error instanceof Error ? error.message : "Delete failed.",
                variant: "error",
              });
            });
        }}
        title="Remove team member?"
        description="Removes this member from the PostgreSQL team roster."
        confirmLabel="Remove Member"
        variant="danger"
      />
    </div>
  );
}
