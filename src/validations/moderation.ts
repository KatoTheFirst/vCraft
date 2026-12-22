import { z } from "zod";
import type { Approval } from "@prisma/client";
// The only moves an admin may make. Anything else answers 409.
export const transitions: Record<Approval, Approval[]> = {
  PENDING: ["APPROVED", "REJECTED"],
  APPROVED: ["RESTRICTED", "SUSPENDED", "BANNED"],
  RESTRICTED: ["APPROVED", "SUSPENDED", "BANNED"],
  SUSPENDED: ["APPROVED", "RESTRICTED", "BANNED"],
  // Final: a banned workshop is never reopened.
  BANNED: [],
  // "Mở lại hồ sơ": the applicant fixes the profile and is reviewed again.
  REJECTED: ["PENDING"],
};
export const approvals = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "RESTRICTED",
  "BANNED",
] as const;
export const review = z
  .object({
    approval: z.enum(approvals),
    version: z.number().int().nonnegative(),
    reviewNote: z.string().trim().max(1000).optional(),
    // Required to ban: the workshop name, typed again by the admin.
    confirmName: z.string().max(200).optional(),
  })
  .strict()
  .refine(
    (r) => r.approval === "APPROVED" || (r.reviewNote?.length ?? 0) >= 5,
    {
      message:
        "Từ chối, ngừng nhận đơn, khóa, cấm hoặc mở lại hồ sơ cần ghi lý do (ít nhất 5 ký tự).",
      path: ["reviewNote"],
    },
  );
export const listQuery = z.object({
  status: z.enum(approvals).catch("PENDING"),
  // A NUL cannot be searched in PostgreSQL; treat such a query as empty.
  q: z
    .string()
    .trim()
    .max(100)
    .refine((s) => !s.includes(String.fromCharCode(0)))
    .catch(""),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
});
