"use client";
import { useState } from "react";
import Link from "next/link";
import { FieldError, ValidForm } from "./valid-form";
import { schemaErrors } from "@/lib/form-errors";
import { credentials, registration } from "@/validations/auth";
export function AccountForm({ register = false }: { register?: boolean }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section
      className={
        register
          ? "mx-auto my-8 max-w-2xl"
          : "mx-auto w-full max-w-[24rem] text-center [&>a]:mt-[1.2rem] [&>a]:block [&>a]:text-left [&>a]:font-bold [&>a]:text-white [&>a]:no-underline"
      }
    >
      {!register && <h1 className="sr-only">Đăng nhập</h1>}
      {register && <h1>Tạo tài khoản</h1>}
      <ValidForm
        check={(form) =>
          schemaErrors(
            register ? registration : credentials,
            Object.fromEntries(new FormData(form)),
          )
        }
        className="max-w-none [&_label]:mt-0 [&_label]:mb-[1.3rem] [&_label]:font-bold [&_input]:mt-[0.45rem] [&_input]:min-h-12 [&_input]:border-4 [&_input]:border-[#d2aa9c] [&_input]:rounded-xl [&_input]:text-brand [&_select]:text-brand [&_button]:w-full [&_button]:mt-[0.9rem] [&_button]:p-3 [&_button]:border-4 [&_button]:border-[#d2aa9c] [&_button]:rounded-xl [&_button]:bg-peach [&_button]:text-brand [&_button]:font-extrabold [&_button]:uppercase"
        onSubmit={async (e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          setBusy(true);
          setMessage("");
          try {
            const r = await fetch(
              "/api/v1/auth/" + (register ? "register" : "login"),
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values),
              },
            );
            const body = await r.json();
            if (!r.ok) throw new Error(body.message);
            location.assign(register ? "/login?registered=1" : "/dashboard");
          } catch (error) {
            setMessage(
              error instanceof Error ? error.message : "Không thể kết nối.",
            );
            setBusy(false);
          }
        }}
      >
        {register && (
          <>
            <label>
              Họ và tên
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={100}
              />
              <FieldError name="name" />
            </label>
            <label>
              Số điện thoại
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="VD: 0912 345 678"
                required
              />
              <FieldError name="phone" />
            </label>
            <label>
              Loại tài khoản
              <select name="role">
                <option value="BUYER">Khách hàng</option>
                <option value="ARTISAN">Nghệ nhân đăng ký mở xưởng</option>
              </select>
            </label>
          </>
        )}
        <label>
          {register ? "Email" : "Tên đăng nhập"}
          <input name="email" type="email" autoComplete="email" required />
          <FieldError name="email" />
        </label>
        {!register && (
          <p className="-mt-2 mb-2 border-b border-white/75 pb-[0.9rem] text-left text-[0.8rem] font-bold text-white">
            Quên mật khẩu?
          </p>
        )}
        <label>
          Mật khẩu
          <input
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 10 : 1}
            required
          />
          <FieldError name="password" />
        </label>
        {register && (
          <small>Ít nhất 10 ký tự, gồm chữ và số, tối đa 72 byte.</small>
        )}
        <button disabled={busy}>
          {busy ? "Đang xử lý…" : register ? "Đăng ký" : "Đăng nhập"}
        </button>
        <p role="status">{message}</p>
      </ValidForm>
      <Link href={register ? "/login" : "/register"}>
        {register ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}
      </Link>
    </section>
  );
}
