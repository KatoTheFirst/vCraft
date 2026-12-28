// Text for searching: no accents, đ -> d, lower case. The database keeps the same
// form of every searched column (`searchText`, migration plain_search).
export const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
// A Prisma filter on `searchText`; LIKE's own wildcards are taken literally.
export const matches = (q: string) => ({
  searchText: { contains: plain(q).replace(/[\\%_]/g, (c) => "\\" + c) },
});
