import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCoordinates,
  formatDate,
  formatPhone,
  formatVnd,
  normalizePhone,
} from "../src/lib/format";
import { errorText, nativeError, schemaErrors } from "../src/lib/form-errors";
import { registration } from "../src/validations/auth";
import { accountPassword } from "../src/validations/account";

test("money, date, coordinates and phone formats", () => {
  assert.equal(formatVnd(1250000), "1.250.000 ₫");
  assert.equal(formatVnd("999999999999999999"), "999.999.999.999.999.999 ₫");
  assert.equal(formatDate("2026-12-31T18:00:00Z"), "1/1/2027", "Vietnam day");
  assert.equal(
    formatCoordinates(20.9756, 105.9132),
    "20.97560° B, 105.91320° Đ",
  );
  assert.equal(formatCoordinates(-1, -2), "1.00000° N, 2.00000° T");
  assert.equal(formatPhone("+84912345678"), "0912 345 678");
  assert.equal(formatPhone("abc"), "abc");
  assert.equal(normalizePhone("0912.345-678 "), "0912345678");
});

const person = {
  name: "An",
  email: "an@example.test",
  role: "BUYER",
  password: "matkhau12345",
};
// The register form shows "VD: 0912 345 678" but the server rejected spaces.
test("a phone number written with spaces or dots is accepted", () => {
  for (const phone of ["0912 345 678", "0912.345.678", "+84 912 345 678"])
    assert.equal(
      registration.parse({ ...person, phone }).phone,
      normalizePhone(phone),
    );
  for (const phone of ["09 1234", " 0912345678", "0912345678 "])
    assert.equal(registration.safeParse({ ...person, phone }).success, false);
});

test("schema messages land on the right field", () => {
  const errors = schemaErrors(
    accountPassword,
    {
      currentPassword: "x",
      newPassword: "matkhaumoi12",
      confirmPassword: "khac",
    },
    { confirmPassword: "again" },
  );
  assert.deepEqual(errors, { again: "Mật khẩu xác nhận không khớp." });
  assert.equal(
    schemaErrors(registration, { ...person, phone: "1" }).phone,
    "Số điện thoại Việt Nam không hợp lệ.",
  );
});

test("input attributes are explained in Vietnamese", () => {
  const field = {
    value: "",
    required: true,
    type: "text",
    validity: {} as Partial<ValidityState>,
  };
  assert.equal(nativeError(field), "Vui lòng nhập trường này.");
  assert.equal(
    nativeError({ ...field, value: "   " }),
    "Vui lòng nhập trường này.",
  );
  assert.equal(nativeError({ ...field, required: false }), "");
  // Spaces in a password count, as they do on the server.
  assert.equal(
    nativeError({
      ...field,
      type: "password",
      value: "  abc123xy  ",
      minLength: 10,
    }),
    "",
  );
  assert.equal(
    nativeError({ ...field, value: "a", minLength: 2 }),
    "Cần ít nhất 2 ký tự.",
  );
  assert.equal(
    nativeError({
      ...field,
      value: "2027-01-05",
      type: "date",
      max: "2027-01-01",
      validity: { rangeOverflow: true },
    }),
    "Muộn nhất là 01/01/2027.",
  );
});

test("browser network errors are shown in Vietnamese, server messages as sent", () => {
  const offline = "Không thể kết nối. Kiểm tra mạng rồi thử lại.";
  assert.equal(errorText(new TypeError("Failed to fetch")), offline);
  assert.equal(errorText(new SyntaxError("Unexpected token <")), offline);
  assert.equal(
    errorText(new Error("Vui lòng đăng nhập.")),
    "Vui lòng đăng nhập.",
  );
  assert.equal(errorText("x", "Tải ảnh thất bại."), "Tải ảnh thất bại.");
});
