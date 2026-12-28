import { ArtisanMap } from "@/frontend/components/maps/artisan-map";
import { publicMapArtisans } from "@/backend/services/maps";
import { FeaturedProductsCarousel } from "@/frontend/components/featured-products-carousel";
import Image from "next/image";
import { Photo } from "@/frontend/components/photo";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Reveal } from "@/frontend/components/reveal";
import { landingContent } from "@/backend/services/home";

export default async function Home() {
  const [{ products, news }, mapArtisans] = await Promise.all([
    landingContent(),
    publicMapArtisans(),
  ]);

  return (
    <div data-home-page className="overflow-hidden bg-peach text-[#70483c]">
      <section
        className="relative min-h-80 overflow-hidden text-white md:min-h-[clamp(19rem,48vw,32rem)]"
        aria-label="Giới thiệu Bát Tràng"
      >
        <Image
          src="/images/bia_bat_trang.jpeg"
          alt="Khu bán gốm ở làng Bát Tràng"
          fill
          priority
          sizes="100vw"
          className="z-0 object-cover object-center brightness-[0.76]"
        />
        {/* Dark gradient under the title keeps white text above 4.5:1 on any part of the photo. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 bg-linear-to-r from-[#24130f]/80 via-[#24130f]/50 to-[#24130f]/10 max-md:bg-linear-to-b max-md:from-[#24130f]/70 max-md:to-[#24130f]/30"
        />
        <div className="relative z-1 mx-auto flex h-full min-h-[inherit] max-w-page flex-col justify-center px-[clamp(1rem,4vw,3rem)] py-[clamp(6rem,18vw,12rem)] font-serif italic uppercase [text-shadow:0_2px_4px_#24130f] [&_p]:m-0 [&_h1]:m-0 [&_h1]:mt-[0.2rem] [&_p]:max-w-108 [&_h1]:max-w-108 [&_p]:text-[clamp(1.4rem,7vw,2.1rem)] [&_h1]:text-[clamp(1.4rem,7vw,2.1rem)] md:[&_p]:text-[clamp(1.75rem,5vw,3.2rem)] md:[&_h1]:text-[clamp(1.75rem,5vw,3.2rem)] [&_p]:leading-[1.05] [&_h1]:leading-[1.05]">
          <p>Làng nghề truyền thống</p>
          <h1>- Nét đẹp văn hóa Việt Nam</h1>
          {/* A div, so the title rules for p above do not reach the sentence. */}
          <div className="mt-4 max-w-108 font-sans text-base normal-case not-italic">
            Tìm xưởng gốm Bát Tràng, đặt hàng số lượng lớn và quét QR để xem sản
            phẩm được làm ra thế nào.
          </div>
          <div className="mt-4 flex flex-wrap gap-3 font-sans text-base font-semibold normal-case not-italic [text-shadow:none] [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:rounded-lg [&_a]:border-2 [&_a]:border-[#fff3ed] [&_a]:px-4 [&_a]:no-underline [&_a:focus-visible]:outline-[#ffd2ac]!">
            <Link href="/products" className="bg-[#fff3ed] text-[#70483c]">
              Xem sản phẩm
            </Link>
            <Link href="/map" className="bg-[#24130f]/40 text-[#fff3ed]">
              Tìm xưởng trên bản đồ
            </Link>
          </div>
        </div>
      </section>

      <HomeSection pattern="sen">
        <SectionHeading>Về chúng tôi</SectionHeading>
        <p className="rise mx-auto mt-0 mb-[1.6rem] max-w-152 text-[0.95rem] text-[#4b3933] italic">
          Làng gốm Bát Tràng là nơi những đôi tay thủ công gìn giữ đất, lửa và
          câu chuyện văn hóa Việt qua nhiều thế hệ.
        </p>
        <Image
          src="/images/gom_lang_nghe.jpeg"
          alt="Các sản phẩm gốm Bát Tràng"
          width={560}
          height={420}
          className="rise mx-auto block h-auto w-full max-w-md object-cover"
        />
      </HomeSection>

      <HomeSection id="products" pattern="hoi-van" dark>
        <SectionHeading>Sản phẩm tiêu biểu</SectionHeading>
        <p className="rise mx-auto mt-0 mb-[1.6rem] max-w-152 text-[0.95rem] text-[#4b3933] italic">
          Những sản phẩm được tuyển chọn từ các xưởng đang hoạt động trong làng
          nghề.
        </p>
        {products.length ? (
          <FeaturedProductsCarousel products={products} />
        ) : (
          <p role="status">Chưa có sản phẩm nào được công khai.</p>
        )}
      </HomeSection>

      <HomeSection pattern="song-nuoc" sides>
        <SectionHeading>Bản đồ làng nghề</SectionHeading>
        <div className="rise">
          <ArtisanMap artisans={mapArtisans} />
          <Link href="/map" className="mt-4 inline-block">
            Khám phá tất cả xưởng trên bản đồ
          </Link>
        </div>
      </HomeSection>

      <HomeSection id="news" pattern="sen" dark sides>
        <SectionHeading>Tin tức</SectionHeading>
        <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-4 md:grid-cols-3">
          {!news.length && (
            <p role="status" className="col-span-full">
              Chưa có tin tức.
            </p>
          )}
          {news.map((item, index) => (
            <article
              style={{ "--i": index } as CSSProperties}
              className={`rise grid overflow-hidden rounded-xl border-[3px] border-clay bg-[#fffaf8] text-left shadow-[0_2px_5px_#4a271f1f] ${index === 0 ? "items-center md:col-span-full md:grid-cols-[18rem_minmax(0,1fr)]" : "grid-rows-[auto_1fr]"}`}
              key={item.id}
            >
              <Photo
                src={item.imageUrl || "/images/gom_lang_nghe.jpeg"}
                alt={
                  item.imageUrl ? item.title : "Không gian làm gốm Bát Tràng"
                }
                width={360}
                height={270}
                sizes={
                  index === 0
                    ? "(min-width: 768px) 288px, 90vw"
                    : "(min-width: 1280px) 340px, (min-width: 768px) 30vw, 90vw"
                }
                className="aspect-[4/3] h-auto w-full p-1 rounded-xl object-cover"
              />
              <div className="flex h-full flex-col justify-center p-[0.8rem]">
                <h3 className="mt-[0.15rem] mb-[0.4rem] line-clamp-2 text-base text-[#34241f]">
                  <Link href={`/news/${item.id}`}>{item.title}</Link>
                </h3>
                <p
                  className={`mt-0 mb-3 text-[0.8rem] text-[#4f3e38] ${index === 0 ? "line-clamp-5" : "line-clamp-3"}`}
                >
                  {item.content}
                </p>
                <Link
                  href={`/news/${item.id}`}
                  className={`inline-block self-start rounded bg-brand px-3 py-[0.4rem] text-xs text-[#fff8f5] no-underline ${index === 0 ? "" : "mt-auto"}`}
                >
                  &gt;&gt; Xem thêm
                </Link>
              </div>
            </article>
          ))}
        </div>
      </HomeSection>
      <Reveal />
    </div>
  );
}

// One band of the page over a faint ceramic pattern. The two tones take turns:
// the pattern of one has the ground colour of the other.
function HomeSection({
  id,
  pattern,
  dark = false,
  sides = false,
  children,
}: {
  id?: string;
  pattern: "sen" | "hoi-van" | "song-nuoc";
  dark?: boolean;
  // Half a pattern on each edge, where the content would hide a centred one.
  sides?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-reveal=""
      className={`relative isolate overflow-hidden px-[clamp(1rem,5vw,4rem)] py-[clamp(2.5rem,6vw,5rem)] text-center ${dark ? "bg-peach text-[#fff3ed]" : "bg-[#fff3ed] text-peach"}`}
    >
      {/* Painted in the text colour of the section. */}
      <div
        aria-hidden="true"
        className={`pattern pattern-${pattern} ${sides ? "pattern-sides" : ""}`}
      />
      <div className="mx-auto max-w-[66rem] text-[#70483c]">{children}</div>
    </section>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="rise mx-auto mt-0 mb-[1.4rem] max-w-3xl border-b-2 border-[#b77e6d] pb-[0.65rem] font-serif text-[clamp(1.15rem,2.5vw,1.65rem)] text-[#805044] uppercase">
      {children}
    </h2>
  );
}
