import { ContentEditor } from "@/components/dashboard/content-editor";
import { requireAdmin } from "../guard";
export default async function NewsEditorPage() {
  await requireAdmin();
  return <ContentEditor key="news" mode="news" />;
}
