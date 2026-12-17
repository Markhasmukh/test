import type { Metadata } from "next";
import { AuthorEditorWorkspace } from "@/components/admin/AuthorEditorWorkspace";

export const metadata: Metadata = {
  title: "Edit Author",
};

export default async function EditAuthorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AuthorEditorWorkspace authorId={id} />;
}
