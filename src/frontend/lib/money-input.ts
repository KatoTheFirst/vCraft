// "2000000" <-> "2.000.000". Pure helpers behind MoneyInput.
export const groupDigits = (text: string) =>
  text
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .replace(/\B(?=(\d{3})+$)/g, ".");
// What a form field holds, as a number; null when empty.
export function moneyValue(value: FormDataEntryValue | null) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits ? Number(digits) : null;
}
