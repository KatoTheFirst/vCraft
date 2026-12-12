import { ContentEditor } from "@/components/dashboard/content-editor";
import { requireAdmin } from "../guard";
export default async function HomepageEditorPage() {
  await requireAdmin();
  return <ContentEditor key="homepage" mode="homepage" />;
}
