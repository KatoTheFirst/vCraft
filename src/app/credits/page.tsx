import credits from "@/shared/config/photo-credits.json";

export const metadata = { title: "Nguồn ảnh" };

// Attribution required by the CC BY-SA licences of the demo photos.
export default function CreditsPage() {
  return (
    <section className="rounded-xl bg-white p-[clamp(1rem,4vw,2rem)]">
      <h1 className="text-balance">Nguồn ảnh</h1>
      <p className="text-pretty">
        Ảnh trên web lấy từ Wikimedia Commons, đã cắt, thu nhỏ và nén. Ảnh của
        sản phẩm mẫu, tin tức và công đoạn chỉ để minh họa: nhiều ảnh là hiện
        vật bảo tàng hoặc cảnh làng nghề, không phải sản phẩm của các xưởng
        trong dữ liệu mẫu. Giấy chứng nhận có chữ “Minh họa” do nhóm tự vẽ.
      </p>
      <p>Hoa văn nền: vẽ riêng cho vCraft bằng SVG.</p>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {credits.map((c) => (
          <li key={c.file} className="py-3 text-sm">
            <p className="m-0 break-words font-bold">{c.title}</p>
            <p className="m-0 text-pretty">
              Tác giả: {c.author} ·{" "}
              <a href={c.url} rel="noopener noreferrer">
                Ảnh gốc
              </a>{" "}
              ·{" "}
              <a href={c.licenseUrl} rel="noopener noreferrer">
                {c.license}
              </a>{" "}
              · {c.note}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
