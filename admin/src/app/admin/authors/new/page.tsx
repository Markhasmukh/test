import type { Metadata } from "next";
import { AuthorEditorWorkspace } from "@/components/admin/AuthorEditorWorkspace";

export const metadata: Metadata = {
  title: "Add Author",
};

export default function NewAuthorPage() {
  return <AuthorEditorWorkspace />;
}
