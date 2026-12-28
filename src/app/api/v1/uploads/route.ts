import { endpoint, Problem } from "@/backend/lib/endpoint";
import { canFulfil } from "@/shared/lib/workshop-access";
import { json } from "@/backend/lib/http";
import { formFiles, multipart } from "@/backend/lib/multipart";
import {
  ImageUploadService,
  admitUpload,
  countUploads,
  purposes,
} from "@/backend/services/media";
import { workshopId } from "@/backend/services/workshop";
import { z } from "zod";
export function POST(req: Request) {
  return endpoint(req, async () => {
    const id = await workshopId();
    // Checked again here so a wrong content type never counts against the limit.
    if (!req.headers.get("content-type")?.startsWith("multipart/form-data;"))
      throw new Problem(415, "Yêu cầu multipart/form-data.");
    await admitUpload(id);
    const form = await multipart(req, 30 * 1024 * 1024 + 65536);
    const purpose = z.enum(purposes).parse(form.get("purpose"));
    if (purpose === "product" || purpose === "production-log")
      await workshopId(canFulfil);
    // admitUpload counted one image; count the rest before processing them.
    const files = formFiles(form);
    if (files.length > 1) await countUploads(id, files.length - 1);
    return json(
      201,
      "Đã xử lý ảnh.",
      await new ImageUploadService().upload(id, purpose, files),
    );
  });
}
