"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

type LocalImage = { id: string; src: string; alt: string };
type ImageGroup = "hero" | "intro";
// Preview images are object URLs only: nothing is uploaded or persisted.
export function ContentEditor({ mode }: { mode: "homepage" | "news" }) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<Record<ImageGroup, LocalImage[]>>({
    hero: [],
    intro: [],
  });
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [error, setError] = useState("");
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const owned = urls.current;
    return () => {
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const click = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        link.hasAttribute("download")
      )
        return;
      if (
        link.href === location.href ||
        link.getAttribute("href")?.startsWith("#")
      )
        return;
      if (
        !window.confirm(
          "Thay đổi chỉ có trong bản xem trước và chưa được lưu. Rời trang?",
        )
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    // Guard browser history too; cancelled Back/Forward restores this entry.
    const currentUrl = location.href;
    const currentState = history.state;
    const pop = (event: PopStateEvent) => {
      if (!window.confirm("Thay đổi chưa được lưu. Rời trang?")) {
        event.stopImmediatePropagation();
        history.pushState(currentState, "", currentUrl);
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", pop, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", pop, true);
    };
  }, [dirty]);
  function selectImages(
    event: ChangeEvent<HTMLInputElement>,
    group: ImageGroup,
    replaceId?: string,
  ) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const max = mode === "news" ? 1 : 6;
    if (
      files.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 5 * 1024 * 1024,
      ) ||
      images[group].length - (replaceId ? 1 : 0) + files.length > max
    ) {
      setError(
        `Chọn ảnh JPEG, PNG hoặc WebP tối đa 5 MiB/ảnh và ${max} ảnh mỗi mục.`,
      );
      return;
    }
    const additions = files.map((file) => {
      const src = URL.createObjectURL(file);
      urls.current.add(src);
      return { id: src, src, alt: "" };
    });
    setImages((previous) => ({
      ...previous,
      [group]: replaceId
        ? previous[group].map((image) =>
            image.id === replaceId
              ? { ...additions[0], alt: image.alt }
              : image,
          )
        : [...previous[group], ...additions],
    }));
    setDirty(true);
    setError("");
  }
  function move(group: ImageGroup, index: number, direction: number) {
    setImages((previous) => {
      const next = [...previous[group]];
      [next[index], next[index + direction]] = [
        next[index + direction],
        next[index],
      ];
      return { ...previous, [group]: next };
    });
    setDirty(true);
  }
  const imageSection = (group: ImageGroup, label: string) => (
    <section className="rounded-xl border border-clay/30 p-4">
      <h2 className="mt-0">{label}</h2>
      <p className="text-xs text-brand">
        JPEG, PNG, WebP · Tối đa 5 MiB/ảnh · Chỉ xem trước trên thiết bị này.
      </p>
      <label>
        Chọn ảnh
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={mode === "homepage"}
          onChange={(event) => selectImages(event, group)}
        />
      </label>
      {!images[group].length && <p className="text-sm">Chưa chọn ảnh.</p>}
      <ol className="m-0 list-none space-y-4 p-0">
        {images[group].map((image, index) => (
          <li key={image.id} className="rounded-lg bg-peach/30 p-3">
            <Image
              src={image.src}
              alt={image.alt || `Ảnh xem trước ${index + 1}`}
              width={300}
              height={180}
              unoptimized
              className="h-36 w-full rounded-lg object-contain"
            />
            <label>
              Mô tả ảnh {index + 1}
              <input
                value={image.alt}
                maxLength={250}
                onChange={(event) => {
                  const alt = event.target.value;
                  setImages((previous) => ({
                    ...previous,
                    [group]: previous[group].map((item) =>
                      item.id === image.id ? { ...item, alt } : item,
                    ),
                  }));
                  setDirty(true);
                }}
              />
            </label>
            <label>
              Thay ảnh {index + 1}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => selectImages(event, group, image.id)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="secondary"
                disabled={index === 0}
                onClick={() => move(group, index, -1)}
                aria-label={`Đưa ảnh ${index + 1} lên`}
              >
                ↑ Lên
              </button>
              <button
                type="button"
                className="secondary"
                disabled={index === images[group].length - 1}
                onClick={() => move(group, index, 1)}
                aria-label={`Đưa ảnh ${index + 1} xuống`}
              >
                ↓ Xuống
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setImages((previous) => ({
                    ...previous,
                    [group]: previous[group].filter(
                      (item) => item.id !== image.id,
                    ),
                  }));
                  setDirty(true);
                }}
              >
                Gỡ ảnh {index + 1}
              </button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
  return (
    <section>
      <h1>{mode === "homepage" ? "Nội dung trang chủ" : "Viết tin tức"}</h1>
      <div className="mb-5 rounded-xl border border-clay bg-peach/50 p-4">
        <strong>Bản thử giao diện — chưa kết nối lưu dữ liệu</strong>
        <p className="mb-0 text-sm">
          Nội dung bên dưới là bản soạn thử, không phải dữ liệu đang xuất bản.
          Ảnh không được tải lên máy chủ. Rời trang sẽ mất thay đổi.
        </p>
      </div>
      <p role="status" className="text-sm text-brand">
        {dirty
          ? "Có thay đổi chưa lưu — chỉ tồn tại trong phiên xem trước này."
          : "Chưa có thay đổi."}
      </p>
      {error && (
        <p role="alert" className="rounded-lg bg-peach p-3">
          {error}
        </p>
      )}
      <div className="mb-5 flex flex-wrap gap-3">
        <button type="button" onClick={() => setPreview(!preview)}>
          {preview ? "Tiếp tục chỉnh sửa" : "Xem trước"}
        </button>
        <button type="button" disabled aria-describedby="save-unavailable">
          Lưu bản nháp
        </button>
        <button type="button" disabled aria-describedby="save-unavailable">
          {mode === "news" ? "Đăng bài" : "Xuất bản thay đổi"}
        </button>
      </div>
      <p id="save-unavailable" className="text-xs">
        Lưu và xuất bản chưa khả dụng: chưa kết nối lưu dữ liệu.
      </p>
      {!preview ? (
        <div className="space-y-5">
          {mode === "homepage" ? (
            <>
              {imageSection("hero", "Ảnh đầu trang")}
              <section className="rounded-xl border border-clay/30 p-4">
                <h2 className="mt-0">Giới thiệu</h2>
                <label>
                  Tiêu đề
                  <input
                    value={title}
                    maxLength={160}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setDirty(true);
                    }}
                  />
                </label>
                <label>
                  Nội dung giới thiệu
                  <textarea
                    className="min-h-48"
                    value={body}
                    maxLength={10000}
                    onChange={(e) => {
                      setBody(e.target.value);
                      setDirty(true);
                    }}
                  />
                </label>
              </section>
              {imageSection("intro", "Ảnh giới thiệu")}
            </>
          ) : (
            <>
              <label>
                Tiêu đề bài viết
                <input
                  value={title}
                  maxLength={160}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setDirty(true);
                  }}
                />
              </label>
              {imageSection("hero", "Ảnh bìa")}
              <label>
                Tóm tắt
                <textarea
                  value={summary}
                  maxLength={500}
                  onChange={(e) => {
                    setSummary(e.target.value);
                    setDirty(true);
                  }}
                />
              </label>
              <label>
                Nội dung bài viết
                <textarea
                  className="min-h-80"
                  value={body}
                  maxLength={20000}
                  onChange={(e) => {
                    setBody(e.target.value);
                    setDirty(true);
                  }}
                />
              </label>
            </>
          )}
        </div>
      ) : (
        <section aria-label="Bản xem trước">
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={device === "desktop"}
              className={device === "desktop" ? "" : "secondary"}
              onClick={() => setDevice("desktop")}
            >
              Máy tính
            </button>
            <button
              type="button"
              aria-pressed={device === "mobile"}
              className={device === "mobile" ? "" : "secondary"}
              onClick={() => setDevice("mobile")}
            >
              Điện thoại
            </button>
          </div>
          <article
            className={`mx-auto overflow-hidden rounded-xl border border-clay bg-peach ${device === "mobile" ? "max-w-[390px]" : "w-full"}`}
          >
            {images.hero.map((image) => (
              <Image
                key={image.id}
                src={image.src}
                alt={image.alt}
                width={900}
                height={450}
                unoptimized
                className="h-auto w-full object-cover"
              />
            ))}
            <div className="p-5">
              <h2>{title || "Tiêu đề bản xem trước"}</h2>
              {summary && <p className="font-semibold">{summary}</p>}
              <p className="whitespace-pre-wrap break-words leading-8">
                {body || "Nội dung sẽ xuất hiện tại đây khi bạn nhập."}
              </p>
              {images.intro.map((image) => (
                <Image
                  key={image.id}
                  src={image.src}
                  alt={image.alt}
                  width={800}
                  height={600}
                  unoptimized
                  className="my-4 h-auto w-full rounded-lg"
                />
              ))}
            </div>
          </article>
        </section>
      )}
    </section>
  );
}
