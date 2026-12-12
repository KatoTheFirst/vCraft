"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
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
        <form
          key={String(password)}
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
                    defaultValue={account.phone ?? ""}
                  />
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
        </form>
      ))}
    </div>
  );
}
