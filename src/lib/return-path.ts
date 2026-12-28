// The only place login may send someone back to. Anything else is ignored, so
// a crafted link cannot turn the login page into an open redirect.
const allowed = [
  /^\/dashboard\/buyer\/quotes\?(category|product|workshop)=[A-Za-z0-9%._~!*'()-]*$/,
  // Public pages, with the filters a visitor had chosen.
  /^\/(products|map|news|artisan|trace|cart)(\/[A-Za-z0-9%_-]+)*(\?[A-Za-z0-9%._~!*'()&=+-]*)?$/,
];
export const returnPath = (value: unknown): string =>
  typeof value === "string" && allowed.some((path) => path.test(value))
    ? value
    : "/dashboard";
