import { NewsEditor } from "@/components/dashboard/news-editor";
import { requireAdmin } from "../../guard";
export const metadata = { title: "Viết tin mới" };
export default async function NewArticlePage() {
  await requireAdmin();
  return <NewsEditor />;
}
