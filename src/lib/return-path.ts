// The only place login may send someone back to. Anything else is ignored, so
// a crafted link cannot turn the login page into an open redirect.
const allowed =
  /^\/dashboard\/buyer\/quotes\?(category|product|workshop)=[A-Za-z0-9%._~!*'()-]*$/;
export const returnPath = (value: unknown) =>
  typeof value === "string" && allowed.test(value) ? value : "/dashboard";
