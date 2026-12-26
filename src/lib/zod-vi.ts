// The one wording for every default validation message, on the server and in
// the browser. A message written on a schema still wins over these.
import { z } from "zod";

const REQUIRED = "Vui lòng nhập trường này.";
const BAD_DATE = "Ngày không hợp lệ.";
const show = (n: number | bigint) => n.toLocaleString("vi-VN");

z.config({
  localeError: (issue) => {
    const empty = issue.input === undefined || issue.input === null;
    switch (issue.code) {
      case "too_big":
        return issue.origin === "string"
          ? `Tối đa ${show(issue.maximum)} ký tự.`
          : issue.origin === "array"
            ? `Tối đa ${show(issue.maximum)} mục.`
            : `Lớn nhất là ${show(issue.maximum)}.`;
      case "too_small":
        if (issue.origin === "string")
          return Number(issue.minimum) <= 1
            ? REQUIRED
            : `Cần ít nhất ${show(issue.minimum)} ký tự.`;
        if (issue.origin === "array")
          return `Chọn ít nhất ${show(issue.minimum)} mục.`;
        return issue.inclusive
          ? `Nhỏ nhất là ${show(issue.minimum)}.`
          : `Phải lớn hơn ${show(issue.minimum)}.`;
      case "invalid_type":
        if (empty) return REQUIRED;
        if (issue.expected === "int") return "Vui lòng nhập số nguyên.";
        if (issue.expected === "number") return "Vui lòng nhập một số.";
        return issue.expected === "date" ? BAD_DATE : "Giá trị không hợp lệ.";
      case "invalid_format":
        if (issue.input === "") return REQUIRED;
        if (issue.format === "email") return "Email không hợp lệ.";
        return issue.format === "datetime" || issue.format === "date"
          ? BAD_DATE
          : "Giá trị không đúng định dạng.";
      case "invalid_value":
        return empty ? REQUIRED : "Giá trị không nằm trong danh sách.";
      case "unrecognized_keys":
        return "Dữ liệu có trường không được phép.";
      default:
        return "Dữ liệu không hợp lệ.";
    }
  },
});
