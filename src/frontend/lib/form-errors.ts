// Field-by-field messages for forms. The rules are the server's own Zod schemas
// (src/validations); the server still validates every request again.
import type { z } from "zod";
import "@/shared/lib/zod-vi";
export type FieldErrors = Record<string, string>;
// `names` maps a schema key to the input's name when they differ.
export function schemaErrors(
  schema: z.ZodType,
  value: unknown,
  names: Record<string, string> = {},
): FieldErrors {
  const result = schema.safeParse(value);
  const errors: FieldErrors = {};
  if (result.success) return errors;
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "");
    errors[names[key] ?? key] ??= issue.message;
  }
  return errors;
}
type Control = {
  value: string;
  required: boolean;
  type: string;
  min?: string;
  max?: string;
  minLength?: number;
  validity: Partial<ValidityState>;
};
// Vietnamese wording for the constraints already written on the input; the
// browser's own messages follow the browser's language.
export function nativeError(field: Control): string {
  // The server does not trim passwords, so their spaces count.
  const value = field.type === "password" ? field.value : field.value.trim();
  if (field.validity.badInput) return "Giá trị không hợp lệ.";
  if (field.required && !value) return "Vui lòng nhập trường này.";
  if (!value) return "";
  if (field.validity.typeMismatch)
    return field.type === "email"
      ? "Email không hợp lệ."
      : "Giá trị không đúng định dạng.";
  if ((field.minLength ?? -1) > 0 && value.length < field.minLength!)
    return `Cần ít nhất ${field.minLength} ký tự.`;
  const date = field.type === "date" || field.type === "datetime-local";
  const limit = (v?: string) =>
    date ? (v ?? "").split("T")[0].split("-").reverse().join("/") : v;
  if (field.validity.rangeUnderflow)
    return `${date ? "Sớm nhất" : "Nhỏ nhất"} là ${limit(field.min)}.`;
  if (field.validity.rangeOverflow)
    return `${date ? "Muộn nhất" : "Lớn nhất"} là ${limit(field.max)}.`;
  if (field.validity.stepMismatch) return "Vui lòng nhập số nguyên.";
  return "";
}
// fetch() rejects with a TypeError when offline and res.json() with a
// SyntaxError on a proxy's HTML page; both carry English browser wording.
export function errorText(err: unknown, fallback = "Không thể lưu.") {
  return err instanceof TypeError || err instanceof SyntaxError
    ? "Không thể kết nối. Kiểm tra mạng rồi thử lại."
    : err instanceof Error
      ? err.message
      : fallback;
}
