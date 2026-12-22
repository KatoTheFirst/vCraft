// Display formats shared by pages and forms. Pure, so they run on both sides.
const VN = "Asia/Ho_Chi_Minh";
export const formatVnd = (value: number | bigint | string) =>
  BigInt(value).toLocaleString("vi-VN") + " ₫";
export const formatDate = (value: Date | string) =>
  new Date(value).toLocaleDateString("vi-VN", { timeZone: VN });
export const formatDateTime = (value: Date | string) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: VN });
export function formatCoordinates(latitude: number, longitude: number) {
  const part = (v: number, positive: string, negative: string) =>
    `${Math.abs(v).toFixed(5)}° ${v < 0 ? negative : positive}`;
  return `${part(latitude, "B", "N")}, ${part(longitude, "Đ", "T")}`;
}
// People type "0912 345 678" or "0912.345.678"; only the digits are stored.
export const normalizePhone = (value: string) => value.replace(/[\s.-]/g, "");
export function formatPhone(value: string) {
  const digits = normalizePhone(value).replace(/^\+84/, "0");
  return /^0\d{9}$/.test(digits)
    ? digits.replace(/(\d{4})(\d{3})(\d{3})/, "$1 $2 $3")
    : value;
}
