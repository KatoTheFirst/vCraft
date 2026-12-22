import { NewsEditor } from "@/components/dashboard/news-editor";
import { requireAdmin } from "../../guard";
export default async function NewArticlePage() {
  await requireAdmin();
  return <NewsEditor />;
}
