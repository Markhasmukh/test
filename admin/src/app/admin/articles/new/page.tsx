import type { Metadata } from "next";
import { ArticleEditorWorkspace } from "@/components/admin/ArticleEditorWorkspace";

export const metadata: Metadata = {
  title: "New Article",
};

export default function NewArticlePage() {
  return <ArticleEditorWorkspace />;
}
