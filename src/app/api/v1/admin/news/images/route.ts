import { db } from "@/backend/lib/db";
import { endpoint, Problem } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { formFiles, multipart } from "@/backend/lib/multipart";
import { authorize } from "@/backend/lib/policy";
import { currentUser } from "@/backend/services/auth";
import {
  ImageUploadService,
  UPLOAD_REQUESTS_PER_15_MIN,
} from "@/backend/services/media";
import { throttle } from "@/backend/services/rate-limit";
// The cover picture of a news article: one image, owned by no workshop.
export function POST(req: Request) {
  return endpoint(req, async () => {
    const admin = authorize(await currentUser(), "ADMIN");
    await throttle(
      db,
      "upload",
      admin.id,
      UPLOAD_REQUESTS_PER_15_MIN,
      "Bạn tải ảnh quá nhiều lần. Vui lòng thử lại sau 15 phút.",
    );
    const files = formFiles(await multipart(req, 5 * 1024 * 1024 + 65536));
    if (files.length !== 1) throw new Problem(400, "Chỉ chọn một ảnh bìa.");
    return json(
      201,
      "Đã xử lý ảnh.",
      await new ImageUploadService().upload(null, "news", files),
    );
  });
}
