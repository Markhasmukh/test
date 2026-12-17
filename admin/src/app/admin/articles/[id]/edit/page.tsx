import type { Metadata } from "next";
import { ArticleEditorWorkspace } from "@/components/admin/ArticleEditorWorkspace";

export const metadata: Metadata = {
  title: "Edit Article",
};

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ArticleEditorWorkspace articleId={id} />;
}
