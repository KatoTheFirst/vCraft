import { publicBatch } from "@/backend/services/catalog";
import { verifyTrace } from "@/backend/services/qr";
import {
  HiddenBatch,
  InvalidStamp,
  TraceView,
} from "@/frontend/components/trace-view";
import { batchCode } from "@/shared/validations/production";
export const metadata = { title: "Truy xuất nguồn gốc" };
// B.3 landing page for signed QR stamps.
export default async function SignedTrace({
  params,
}: PageProps<"/trace/[code]/[signature]">) {
  const { code, signature } = await params;
  // Check the signature before reading the database: any bad stamp gets the
  // same warning, so it reveals neither whether the code nor the signature
  // was wrong, nor whether the batch exists.
  if (!verifyTrace(code, signature)) return <InvalidStamp />;
  const parsed = batchCode.safeParse(code);
  const batch = parsed.success ? await publicBatch(parsed.data) : null;
  if (!batch) return <HiddenBatch />;
  return <TraceView batch={batch} verification="verified" />;
}
