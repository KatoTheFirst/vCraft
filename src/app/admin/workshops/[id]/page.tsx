import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/backend/lib/db";
import { Problem } from "@/backend/lib/endpoint";
import { workshopForReview } from "@/backend/services/moderation";
import { OpenInMaps } from "@/frontend/components/open-in-maps";
import { ReviewPanel } from "@/frontend/components/workshop-review";
import { dateVN, statusLabel } from "@/shared/lib/review-format";
import { requireAdmin } from "../../guard";
export const metadata = { title: "Hồ sơ xưởng" };
export default async function WorkshopReview({
  params,
}: PageProps<"/admin/workshops/[id]">) {
  const user = await requireAdmin();
  const w = await workshopForReview(db, user, (await params).id).catch((e) => {
    if (e instanceof Problem && e.code === 404) notFound();
    throw e;
  });
  return (
    <article>
      <p>
        <Link href="/admin/workshops">← Danh sách hộ gia đình</Link>
      </p>
      <h1>{w.name}</h1>
      <ReviewPanel key={w.version} workshop={w} />
      <section className="card">
        <h2>Lịch sử xử lý</h2>
        {w.statusChanges.length ? (
          <ol>
            {w.statusChanges.map((c) => (
              <li key={c.id}>
                {dateVN(c.createdAt)} · {statusLabel[c.fromStatus]} →{" "}
                <strong>{statusLabel[c.toStatus]}</strong> · bởi {c.admin.name}
                {c.reason && <> · Lý do: {c.reason}</>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">Chưa có lần đổi trạng thái nào.</p>
        )}
      </section>
      <section className="card">
        <h2>Thông tin đăng ký</h2>
        <dl className="facts">
          <dt>Chủ hộ</dt>
          <dd>{w.user.name}</dd>
          <dt>Email</dt>
          <dd>{w.user.email}</dd>
          <dt>Số điện thoại</dt>
          <dd>{w.user.phone ?? "—"}</dd>
          <dt>Làng nghề</dt>
          <dd>{w.village.name}</dd>
          <dt>Ngày đăng ký</dt>
          <dd>{dateVN(w.createdAt)}</dd>
          <dt>Vị trí xưởng</dt>
          <dd>
            <OpenInMaps latitude={w.latitude} longitude={w.longitude} />
          </dd>
          <dt>Đón khách</dt>
          <dd>{w.isOpen ? "Đang mở cửa" : "Chưa mở cửa"}</dd>
        </dl>
      </section>
      <section className="card">
        <h2>Lịch sử gia đình</h2>
        <p>{w.familyHistory || "Chưa khai báo."}</p>
        <h2>Câu chuyện làm nghề</h2>
        <p>{w.story || "Chưa khai báo."}</p>
      </section>
      {(["certificates", "images"] as const).map((field) => (
        <section key={field} className="card">
          <h2>
            {field === "certificates" ? "Chứng nhận chất lượng" : "Ảnh xưởng"}
          </h2>
          {w[field].length ? (
            <div className="gallery">
              {w[field].map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noopener">
                  <Image
                    unoptimized
                    width={240}
                    height={180}
                    src={url.replace(/\/web$/, "/thumb")}
                    alt={
                      (field === "certificates"
                        ? "Chứng nhận "
                        : "Ảnh xưởng ") +
                      (i + 1)
                    }
                  />
                </a>
              ))}
            </div>
          ) : (
            <p className="empty">Chưa tải lên.</p>
          )}
        </section>
      ))}
    </article>
  );
}
