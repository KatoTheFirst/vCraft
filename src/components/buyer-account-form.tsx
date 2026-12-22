"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FieldError, ValidForm } from "./valid-form";
import { schemaErrors } from "@/lib/form-errors";
import { formatPhone } from "@/lib/format";
import { accountInfo, accountPassword } from "@/validations/account";
export function BuyerAccountForm({
  account,
}: {
  account: { name: string; email: string; phone: string | null };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [infoMessage, setInfoMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  return (
    <div className="space-y-6">
      {([false, true] as const).map((password) => (
        <ValidForm
          key={String(password)}
          check={(form) =>
            schemaErrors(
              password ? accountPassword : accountInfo,
              Object.fromEntries(new FormData(form)),
            )
          }
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const form = e.currentTarget;
            const values = Object.fromEntries(new FormData(form));
            const message = password ? setPasswordMessage : setInfoMessage;
            setBusy(true);
            message("");
            try {
              const response = await fetch(
                password ? "/api/v1/account/password" : "/api/v1/account",
                {
                  method: password ? "POST" : "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(values),
                },
              );
              const result = await response.json();
              if (!response.ok)
                throw new Error(result.message || "Không thể lưu thay đổi.");
              message(result.message);
              if (password) {
                form.reset();
                router.replace("/login");
              }
              router.refresh();
            } catch (error) {
              message(
                error instanceof Error
                  ? error.message
                  : "Không thể lưu thay đổi.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy}>
            <legend>{password ? "Đổi mật khẩu" : "Thông tin tài khoản"}</legend>
            {password ? (
              <>
                <p className="text-sm">
                  Sau khi đổi mật khẩu, mọi phiên đăng nhập sẽ kết thúc. Vui
                  lòng đăng nhập lại.
                </p>
                <label>
                  Mật khẩu hiện tại
                  <input
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                    maxLength={128}
                  />
                  <FieldError name="currentPassword" />
                </label>
                <label>
                  Mật khẩu mới
                  <input
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    maxLength={72}
                  />
                  <FieldError name="newPassword" />
                </label>
                <p className="text-sm">
                  Ít nhất 10 ký tự, có chữ và số; tối đa 72 byte.
                </p>
                <label>
                  Xác nhận mật khẩu mới
                  <input
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    maxLength={128}
                  />
                  <FieldError name="confirmPassword" />
                </label>
              </>
            ) : (
              <>
                <label>
                  Họ và tên
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={100}
                    defaultValue={account.name}
                  />
                  <FieldError name="name" />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    readOnly
                    value={account.email}
                    className="bg-peach/30!"
                  />
                </label>
                <label>
                  Số điện thoại
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    defaultValue={formatPhone(account.phone ?? "")}
                  />
                  <FieldError name="phone" />
                </label>
              </>
            )}
            <button type="submit">
              {busy
                ? "Đang xử lý…"
                : password
                  ? "Đổi mật khẩu"
                  : "Lưu thông tin"}
            </button>
            <p role="status">{password ? passwordMessage : infoMessage}</p>
          </fieldset>
        </ValidForm>
      ))}
    </div>
  );
}
