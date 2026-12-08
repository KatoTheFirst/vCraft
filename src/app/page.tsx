import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { landingContent } from "@/services/home";

const fallbackProducts = [
  {
    id: "demo-coc-men-lam",
    name: "Lọ gốm Hoa Sen",
    category: "Gốm trang trí",
    story: "Sản phẩm thủ công hoàn thiện theo từng mẻ nhỏ.",
    images: [],
    artisan: { name: "Xưởng gốm Bát Tràng" },
  },
];

const fallbackNews = [
  {
    id: "welcome",
    title: "What is Lorem Ipsum?",
    content:
      "Khám phá câu chuyện nghề, những người thợ và các sản phẩm gốm được làm tại Bát Tràng.",
  },
];

export default async function Home() {
  const { products, news } = await landingContent();
  const displayedProducts = products.length > 0 ? products : fallbackProducts;
  const displayedNews = news.length > 0 ? news : fallbackNews;

  return (
    <div className="overflow-hidden bg-peach text-[#70483c]">
      <section
        className="relative min-h-80 overflow-hidden text-white md:min-h-[clamp(19rem,48vw,32rem)]"
        aria-label="Giới thiệu Bát Tràng"
      >
        <Image
          src="/images/bao_tang_bat_trang.jpeg"
          alt="Bảo tàng Bát Tràng"
          fill
          priority
          sizes="100vw"
          className="z-0 object-cover object-center brightness-[0.76]"
        />
        <div className="relative z-1 mx-auto flex h-full min-h-[inherit] max-w-[70rem] flex-col justify-center px-[clamp(1.25rem,7vw,4rem)] py-[clamp(6rem,18vw,12rem)] font-serif italic uppercase [text-shadow:0_2px_4px_#24130f] [&_p]:m-0 [&_h1]:m-0 [&_h1]:mt-[0.2rem] [&_p]:max-w-[27rem] [&_h1]:max-w-[27rem] [&_p]:text-[clamp(1.4rem,7vw,2.1rem)] [&_h1]:text-[clamp(1.4rem,7vw,2.1rem)] md:[&_p]:text-[clamp(1.75rem,5vw,3.2rem)] md:[&_h1]:text-[clamp(1.75rem,5vw,3.2rem)] [&_p]:leading-[1.05] [&_h1]:leading-[1.05]">
          <p>Làng nghề truyền thống</p>
          <h1>- Nét đẹp văn hóa Việt Nam</h1>
        </div>
      </section>

      <div className="mx-auto max-w-[62rem]">
        <section className="px-[clamp(1rem,5vw,4rem)] py-[clamp(2.5rem,6vw,5rem)] text-center">
          <SectionHeading>Về chúng tôi</SectionHeading>
          <p className="mx-auto mt-0 mb-[1.6rem] max-w-[38rem] text-[0.95rem] text-[#4b3933] italic">
            Làng gốm Bát Tràng là nơi những đôi tay thủ công gìn giữ đất, lửa và
            câu chuyện văn hóa Việt qua nhiều thế hệ.
          </p>
          <Image
            src="/images/gom_bat_trang.jpeg"
            alt="Các sản phẩm gốm Bát Tràng"
            width={560}
            height={420}
            className="mx-auto block h-auto w-full max-w-md object-cover"
          />
        </section>

        <section
          className="px-[clamp(1rem,5vw,4rem)] py-[clamp(2.5rem,6vw,5rem)] text-center bg-[#fff9f6]/55"
          id="products"
        >
          <SectionHeading>Sản phẩm tiêu biểu</SectionHeading>
          <p className="mx-auto mt-0 mb-[1.6rem] max-w-[38rem] text-[0.95rem] text-[#4b3933] italic">
            Những sản phẩm được tuyển chọn từ các xưởng đang hoạt động trong
            làng nghề.
          </p>
          <div className="mx-auto mt-8 flex max-w-4xl flex-wrap items-start justify-center gap-4 md:pb-8 md:[&>article:nth-child(even)]:translate-y-8">
            {displayedProducts.map((product) => (
              <article
                className="w-full max-w-60 overflow-hidden rounded-xl border-[3px] border-clay bg-[#fffaf8] text-left shadow-[0_2px_5px_#4a271f1f] md:w-[calc((100%-3rem)/4)] [&_h3]:mt-[0.15rem] [&_h3]:mb-[0.4rem] [&_h3]:text-base [&_h3]:text-[#34241f] [&_p]:mt-0 [&_p]:mb-3 [&_p]:text-[0.8rem] [&_p]:text-[#4f3e38]"
                key={product.id}
              >
                <div className="p-1">
                  <Image
                    src={product.images[0] || "/images/gom_bat_trang.jpeg"}
                    alt={product.name}
                    width={260}
                    height={190}
                    unoptimized
                    className="block h-40 w-full rounded-lg object-cover"
                  />
                </div>
                <div className="p-[0.85rem]">
                  <p className="text-[#9a6353]! text-[0.7rem]! font-bold uppercase">
                    {product.category}
                  </p>
                  <h3>{product.name}</h3>
                  <p>{product.story || product.artisan.name}</p>
                  <Link
                    href={`/products/${product.id}`}
                    className="inline-block rounded px-3 py-[0.4rem] bg-brand text-[#fff8f5] text-xs no-underline"
                  >
                    Xem chi tiết
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="px-[clamp(1rem,5vw,4rem)] py-[clamp(2.5rem,6vw,5rem)] text-center">
          <SectionHeading>Bản đồ làng nghề</SectionHeading>
          <div className="mx-auto mt-8 grid min-h-64 max-w-md place-items-center gap-[0.65rem] bg-[#d8d8d8] p-8 text-center text-[#201918] [&_strong]:text-[1.15rem] [&_span]:text-[0.85rem] [&_a]:text-brand [&_a]:font-bold">
            <strong>Khám phá các xưởng gốm Bát Tràng</strong>
            <span>Bản đồ sẽ hiển thị các xưởng đang mở cửa đón khách.</span>
            <Link href="/artisan/xuong-men-ngoc-demo">Xem xưởng tiêu biểu</Link>
          </div>
        </section>

        <section
          className="px-[clamp(1rem,5vw,4rem)] py-[clamp(2.5rem,6vw,5rem)] text-center bg-[#fff9f6]/55"
          id="news"
        >
          <SectionHeading>Tin tức</SectionHeading>
          <div className="mx-auto mt-8 grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-3">
            {displayedNews.map((item, index) => (
              <article
                className={
                  index === 0
                    ? "overflow-hidden rounded-xl border-[3px] border-clay bg-[#fffaf8] text-left shadow-[0_2px_5px_#4a271f1f] [&_h3]:mt-[0.15rem] [&_h3]:mb-[0.4rem] [&_h3]:text-base [&_h3]:text-[#34241f] [&_p]:mt-0 [&_p]:mb-3 [&_p]:text-[0.8rem] [&_p]:text-[#4f3e38] [&>div]:p-[0.8rem] col-span-full grid grid-cols-1 items-center md:grid-cols-[minmax(12rem,1fr)_1.35fr]"
                    : "overflow-hidden rounded-xl border-[3px] border-clay bg-[#fffaf8] text-left shadow-[0_2px_5px_#4a271f1f] [&_h3]:mt-[0.15rem] [&_h3]:mb-[0.4rem] [&_h3]:text-base [&_h3]:text-[#34241f] [&_p]:mt-0 [&_p]:mb-3 [&_p]:text-[0.8rem] [&_p]:text-[#4f3e38] [&>div]:p-[0.8rem]"
                }
                key={item.id}
              >
                <figure className="m-0 p-1">
                  <Image
                    src="/images/gom_bat_trang.jpeg"
                    alt="Không gian làm gốm Bát Tràng"
                    width={360}
                    height={220}
                    className="block h-44 w-full rounded-lg object-cover md:h-32"
                  />
                </figure>
                <div>
                  <h3>
                    <Link href={news.length ? `/news/${item.id}` : "/news"}>
                      {item.title}
                    </Link>
                  </h3>
                  <p>{item.content.slice(0, 240)}</p>
                  <Link
                    href={news.length ? `/news/${item.id}` : "/news"}
                    className="inline-block rounded px-3 py-[0.4rem] bg-brand text-[#fff8f5] text-xs no-underline"
                  >
                    &gt;&gt; Xem thêm
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="mx-auto mt-0 mb-[1.4rem] max-w-3xl border-b-2 border-[#b77e6d] pb-[0.65rem] font-serif text-[clamp(1.15rem,2.5vw,1.65rem)] text-[#805044] uppercase">
      {children}
    </h2>
  );
}
