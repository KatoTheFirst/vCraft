import { boundedBody, Problem } from "./endpoint";
export async function multipart(req: Request, max: number) {
  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data;"))
    throw new Problem(415, "Yêu cầu multipart/form-data.");
  const bytes = await boundedBody(req, max);
  try {
    return await new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": type },
    }).formData();
  } catch {
    throw new Problem(400, "Dữ liệu multipart không hợp lệ.");
  }
}
export function formFiles(form: FormData) {
  const files = form.getAll("files");
  if (!files.every((file): file is File => file instanceof File))
    throw new Problem(400, "Thiếu tệp ảnh.");
  return files;
}
