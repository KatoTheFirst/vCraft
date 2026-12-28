// 7.2: admin-only management of community news.
import type { Approval, PrismaClient, Role } from "@prisma/client";
import { Problem } from "@/backend/lib/endpoint";
import { authorize } from "@/backend/lib/policy";
import {
  newsCreate,
  newsPage,
  newsPin,
  newsUpdate,
  newsVersion,
  type NewsFields,
} from "@/shared/validations/news";
type Client = Pick<
  PrismaClient,
  "communityNews" | "mediaAsset" | "$executeRaw"
>;
type Viewer = {
  id: string;
  role: Role;
  profile: { approval: Approval } | null;
} | null;
export const NEWS_PAGE_SIZE = 20;
const newsId = /^[A-Za-z0-9_-]{1,64}$/;
const missing = () => new Problem(404, "Không tìm thấy bài viết.");
const stale = () =>
  new Problem(409, "Bài viết vừa được thay đổi. Tải lại trang rồi thử lại.");
const row = {
  id: true,
  title: true,
  content: true,
  category: true,
  imageUrl: true,
  pinned: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;
function known(id: string) {
  if (!newsId.test(id)) throw missing();
  return id;
}
async function ownImage(client: Client, url: string | null) {
  const id = url && /^\/media\/([a-f0-9-]{36})\/web$/.exec(url)?.[1];
  if (!id) return;
  const found = await client.mediaAsset.count({
    where: { id, artisanId: null, purpose: "news" },
  });
  if (!found) throw new Problem(400, "Ảnh không tồn tại hoặc sai mục đích.");
}
// A published article keeps its first publication time when edited.
function publication(data: NewsFields, current: Date | null, now: Date) {
  if (data.status === "draft") return null;
  if (data.status === "publish")
    return current && current <= now ? current : now;
  const at = data.publishAt ? new Date(data.publishAt) : null;
  if (!at || at <= now)
    throw new Problem(400, "Thời điểm hẹn đăng phải ở tương lai.");
  return at;
}
export async function listAllNews(
  client: Client,
  viewer: Viewer,
  rawPage: unknown,
) {
  authorize(viewer, "ADMIN");
  const page = newsPage.parse(rawPage ?? 1);
  const rows = await client.communityNews.findMany({
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * NEWS_PAGE_SIZE,
    take: NEWS_PAGE_SIZE + 1,
    select: row,
  });
  return {
    page,
    hasNext: rows.length > NEWS_PAGE_SIZE,
    items: rows.slice(0, NEWS_PAGE_SIZE),
  };
}
export async function readNews(client: Client, viewer: Viewer, id: string) {
  authorize(viewer, "ADMIN");
  const found = await client.communityNews.findUnique({
    where: { id: known(id) },
    select: row,
  });
  if (!found) throw missing();
  return found;
}
export async function createNews(client: Client, viewer: Viewer, raw: unknown) {
  const admin = authorize(viewer, "ADMIN");
  const data = newsCreate.parse(raw);
  await ownImage(client, data.imageUrl);
  const now = new Date();
  return client.communityNews.create({
    data: {
      authorId: admin.id,
      title: data.title,
      content: data.content,
      category: data.category,
      imageUrl: data.imageUrl,
      publishedAt: publication(data, null, now),
      createdAt: now,
      updatedAt: now,
    },
    select: row,
  });
}
export async function updateNews(
  client: Client,
  viewer: Viewer,
  id: string,
  raw: unknown,
) {
  authorize(viewer, "ADMIN");
  const data = newsUpdate.parse(raw);
  const current = await readNews(client, viewer, id);
  await ownImage(client, data.imageUrl);
  const now = new Date();
  // The version check and the write are one statement.
  const { count } = await client.communityNews.updateMany({
    where: { id, updatedAt: new Date(data.version) },
    data: {
      title: data.title,
      content: data.content,
      category: data.category,
      imageUrl: data.imageUrl,
      publishedAt: publication(data, current.publishedAt, now),
      updatedAt: now,
    },
  });
  if (!count) throw stale();
  return readNews(client, viewer, id);
}
export async function pinNews(
  client: Client,
  viewer: Viewer,
  id: string,
  raw: unknown,
) {
  authorize(viewer, "ADMIN");
  const { pinned } = newsPin.parse(raw);
  // Raw SQL leaves updatedAt alone: pinning is not an edit of the article.
  const count = await client.$executeRaw`
    UPDATE "CommunityNews" SET pinned = ${pinned} WHERE id = ${known(id)}`;
  if (!count) throw missing();
  return readNews(client, viewer, id);
}
export async function deleteNews(
  client: Client,
  viewer: Viewer,
  id: string,
  raw: unknown,
) {
  authorize(viewer, "ADMIN");
  const { version } = newsVersion.parse(raw);
  const { count } = await client.communityNews.deleteMany({
    where: { id: known(id), updatedAt: new Date(version) },
  });
  if (count) return;
  await readNews(client, viewer, id);
  throw stale();
}
