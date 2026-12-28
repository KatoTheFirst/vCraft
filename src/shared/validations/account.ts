import { z } from "zod";
import { registration, credentials } from "./auth";
export const accountInfo = registration
  .pick({ name: true, phone: true })
  .strict();
export const accountPassword = z
  .object({
    currentPassword: credentials.shape.password,
    newPassword: registration.shape.password,
    confirmPassword: z.string().max(128),
  })
  .strict()
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });
